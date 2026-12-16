#include "routes/Routes.h"
#include "AppContext.h"
#include "middleware/AuthMiddleware.h"
#include "services/DemoStore.h"
#include "config/Env.h"
#include <iostream>
#include <algorithm>
#include <cctype>

using json = nlohmann::json;

namespace zh {

static std::string lower(std::string s) { std::transform(s.begin(),s.end(),s.begin(),[](unsigned char c){return (char)std::tolower(c);}); return s; }
static json bodyJson(const crow::request& req) { try { return json::parse(req.body); } catch(...) { return json::object(); } }

// Every AuthController response goes through this helper so the browser
// frontend (served from another origin) can read it.
static crow::response cors(crow::response res) {
    // CORS headers are added globally by CorsMiddleware; only set JSON here.
    res.add_header("Content-Type", "application/json");
    return res;
}

static crow::response jsonReply(int code, const json& j) { return cors(crow::response(code, j.dump())); }

static std::string urlEncodeComponent(const std::string& s) {
    static const char* hex = "0123456789ABCDEF";
    std::string out;
    for (unsigned char c : s) {
        if (std::isalnum(c) || c=='-' || c=='_' || c=='.' || c=='~') out += (char)c;
        else { out += '%'; out += hex[(c>>4)&0xF]; out += hex[c&0xF]; }
    }
    return out;
}

static std::string appBaseUrl() {
    // APP_URL/SITE_URL is used for OAuth redirect targets (frontend origin).
    std::string u = Env::get("APP_URL", Env::get("SITE_URL", "http://localhost:8080"));
    while (!u.empty() && u.back() == '/') u.pop_back();
    return u;
}

void registerAuthRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app, "/api/health").methods(crow::HTTPMethod::Get)([](){
        return jsonReply(200, json{{"status","ok"},{"service","Zero Hunger C++ API"}});
    });

    CROW_ROUTE(app, "/api/config").methods(crow::HTTPMethod::Get)([&ctx](){
        bool configured = ctx.supabase().isConfigured();
        // Google OAuth is available when Supabase is configured. The actual provider must
        // also be enabled in Supabase Dashboard, but we never expose secrets here.
        json social = {
            {"email", Env::get("ZH_SOCIAL_EMAIL", "")},
            {"facebook", Env::get("ZH_SOCIAL_FACEBOOK", "")},
            {"instagram", Env::get("ZH_SOCIAL_INSTAGRAM", "")},
            {"x", Env::get("ZH_SOCIAL_X", "")}
        };
        return jsonReply(200, json{
            {"supabase_configured",configured},
            {"supabase_url",configured ? ctx.supabase().url() : ""},
            {"mode",configured ? "supabase" : "demo"},
            {"demo_notice",configured ? "" : "Demo mode: data is fictional and resets when server restarts."},
            {"google_available", configured},
            {"social_links", social},
            {"tagline","Save Food. Share Hope. Make a Difference."}
        });
    });

    CROW_ROUTE(app, "/api/auth/register").methods(crow::HTTPMethod::Post, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        json b = bodyJson(req);
        std::string role = lower(b.value("role",""));
        if (role != "donor" && role != "receiver")
            return jsonReply(400, jsonError(400,"Role must be donor or receiver. Admin accounts cannot be publicly registered."));
        std::string email=b.value("email",""), password=b.value("password",""), name=b.value("full_name","");
        if(email.empty()||password.empty()||name.empty()) return jsonReply(400,jsonError(400,"full_name, email and password are required."));
        if(password.size()<6) return jsonReply(400,jsonError(400,"Password must be at least 6 characters."));
        if(!ctx.demoMode()) {
            json safeBody = b; safeBody.erase("password");
            auto r = ctx.auth().signUp(email,password,role,name,safeBody);
            return jsonReply(r.status, r.data);
        }
        return jsonReply(200, DemoStore::instance().registerUser(role,b));
    });

    CROW_ROUTE(app, "/api/auth/login").methods(crow::HTTPMethod::Post, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        json b = bodyJson(req);
        std::string email=b.value("email",""), password=b.value("password","");
        if(email.empty()||password.empty()) return jsonReply(400,jsonError(400,"Email and password are required."));
        if(!ctx.demoMode()) {
            auto r = ctx.auth().signIn(email,password);
            if(!r.ok) return jsonReply(r.status, r.data);
            std::string wanted = lower(b.value("expected_role",""));
            if(!wanted.empty() && r.data.value("role","")!=wanted) return jsonReply(403,jsonError(403,"This account does not belong to the selected portal."));
            return jsonReply(200, r.data);
        }
        json out = DemoStore::instance().login(email,password);
        if(out.contains("error")) return jsonReply(401, out);
        std::string wanted = lower(b.value("expected_role",""));
        if(!wanted.empty() && out.value("role","")!=wanted) return jsonReply(403,jsonError(403,"This account does not belong to the selected portal."));
        return jsonReply(200, out);
    });

    CROW_ROUTE(app, "/api/auth/logout").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req){
        if(ctx.demoMode()) { DemoStore::instance().logout(); return jsonReply(200, json{{"message","Signed out."}}); }
        auto r = ctx.auth().signOut(bearerFromHeader(req.get_header_value("Authorization")));
        return jsonReply(r.ok?200:400, r.data);
    });

    CROW_ROUTE(app, "/api/auth/refresh").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req){
        json b=bodyJson(req); std::string token=b.value("refresh_token","");
        if(token.empty()) return jsonReply(400,jsonError(400,"refresh_token is required."));
        if(ctx.demoMode()) return jsonReply(200,json{{"access_token","demo-token-refreshed"},{"demo",true}});
        auto r=ctx.auth().refresh(token); return jsonReply(r.ok?200:401, r.data);
    });

    // Google OAuth URL (real Supabase GoTrue). Frontend redirects the browser to this URL.
    auto googleHandler = [&ctx](const crow::request& req) {
        if (ctx.demoMode()) {
            return jsonReply(200, json{{"url",""},{"demo",true},{"message","Google sign-in requires Supabase credentials. Configure SUPABASE_URL and SUPABASE_ANON_KEY to enable real OAuth."}});
        }
        std::string role = lower(req.url_params.get("role") ? req.url_params.get("role") : "");
        if (role.empty()) {
            json b = bodyJson(req);
            role = lower(b.value("role", ""));
        }
        if (!role.empty() && role != "donor" && role != "receiver") role.clear();

        std::string redirectTo = appBaseUrl() + "/auth-callback.html";
        if (!role.empty()) redirectTo += "?role=" + urlEncodeComponent(role);
        std::string url = ctx.supabase().url() + "/auth/v1/authorize?provider=google&redirect_to=" + urlEncodeComponent(redirectTo);
        return jsonReply(200, json{{"url", url}, {"demo", false}});
    };
    CROW_ROUTE(app, "/api/auth/google").methods(crow::HTTPMethod::Get, crow::HTTPMethod::Post, crow::HTTPMethod::Options)([googleHandler](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        return googleHandler(req);
    });

    // OAuth callback: frontend sends tokens extracted from the URL fragment.
    CROW_ROUTE(app, "/api/auth/callback").methods(crow::HTTPMethod::Post, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        json b = bodyJson(req);
        std::string accessToken = b.value("access_token", "");
        std::string refreshToken = b.value("refresh_token", "");
        if (ctx.demoMode()) return jsonReply(400, jsonError(400, "OAuth callback is unavailable in demo mode."));
        if (accessToken.empty()) return jsonReply(400, jsonError(400, "access_token is required."));

        auto user = ctx.auth().validateToken(accessToken);
        if (!user) return jsonReply(401, jsonError(401, "Invalid or expired OAuth token."));
        if (user->role.empty()) return jsonReply(403, jsonError(403, "No application profile/role found for this account. Please register as donor or receiver first."));

        auto prof = ctx.auth().profileForUser(user->id, accessToken);
        json out = {
            {"access_token", accessToken},
            {"refresh_token", refreshToken},
            {"id", user->id},
            {"email", user->email},
            {"role", user->role},
            {"demo", false}
        };
        if (prof.ok && prof.data.is_object()) {
            out["full_name"] = prof.data.value("full_name", "");
            out["city"] = prof.data.value("city", "");
            out["profile"] = prof.data;
        }
        return jsonReply(200, out);
    });

    CROW_ROUTE(app, "/api/auth/forgot-password").methods(crow::HTTPMethod::Post, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        json b = bodyJson(req);
        std::string email = b.value("email", "");
        if (email.empty()) return jsonReply(400, jsonError(400, "Email is required."));
        if (ctx.demoMode()) {
            return jsonReply(200, json{{"message","Demo mode: password reset emails are not sent. Use a demo account password or configure Supabase."},{"demo",true}});
        }
        std::string redirectTo = appBaseUrl() + "/reset-password.html";
        auto r = ctx.auth().forgotPassword(email, redirectTo);
        return jsonReply(r.ok ? 200 : r.status, r.data);
    });

    CROW_ROUTE(app, "/api/auth/reset-password").methods(crow::HTTPMethod::Post, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        json b = bodyJson(req);
        std::string accessToken = b.value("access_token", "");
        if (accessToken.empty()) accessToken = bearerFromHeader(req.get_header_value("Authorization"));
        std::string password = b.value("password", "");
        if (ctx.demoMode()) {
            return jsonReply(400, jsonError(400, "Password reset is unavailable in demo mode. Demo accounts use fixed demo passwords."));
        }
        if (password.size() < 6) return jsonReply(400, jsonError(400, "Password must be at least 6 characters."));
        if (accessToken.empty()) return jsonReply(400, jsonError(400, "A reset session token is required. Open the reset link from your email."));
        auto r = ctx.auth().resetPassword(accessToken, password);
        return jsonReply(r.ok ? 200 : r.status, r.data);
    });

    CROW_ROUTE(app, "/api/auth/me").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        std::string token=bearerFromHeader(req.get_header_value("Authorization"));
        if(ctx.demoMode()) {
            if(token.rfind("demo-token-",0)!=0) return jsonReply(401,jsonError(401,"Invalid demo token."));
            std::string id=token.substr(11);
            for(auto& u:DemoStore::instance().adminList("profiles","")) if(u.value("id","")==id) { json out=u; out.erase("password_demo"); return jsonReply(200,out); }
            return jsonReply(401,jsonError(401,"Invalid demo token."));
        }
        auto u=AuthMiddleware::authenticate(ctx.auth(),token);
        if(!u) return jsonReply(401,jsonError(401,"Invalid or expired token."));
        auto prof = ctx.auth().profileForUser(u->id, token);
        if (prof.ok && prof.data.is_object()) return jsonReply(200, prof.data);
        // Fallback keeps endpoint functional even if profiles row is missing.
        return jsonReply(200,json{{"id",u->id},{"email",u->email},{"role",u->role},{"full_name",""},{"city",""}});
    });

    // Profile update (safe fields only). Never allows role/verification changes.
    CROW_ROUTE(app, "/api/profile").methods(crow::HTTPMethod::Put, crow::HTTPMethod::Options)([&ctx](const crow::request& req){
        if (req.method == crow::HTTPMethod::Options) return cors(crow::response(204));
        std::string token=bearerFromHeader(req.get_header_value("Authorization"));
        json b = bodyJson(req);
        json safe = json::object();
        if (b.contains("full_name")) safe["full_name"] = b.value("full_name", "");
        if (b.contains("phone")) safe["phone"] = b.value("phone", "");
        if (b.contains("city")) safe["city"] = b.value("city", "");
        if (b.contains("address")) safe["address"] = b.value("address", "");
        if (b.contains("avatar_url")) safe["avatar_url"] = b.value("avatar_url", "");
        if (safe.empty()) return jsonReply(400, jsonError(400, "No safe profile fields provided."));

        if (ctx.demoMode()) {
            if (token.rfind("demo-token-",0)!=0) return jsonReply(401,jsonError(401,"Invalid demo token."));
            std::string id = token.substr(11);
            json out = DemoStore::instance().updateProfile(id, safe);
            if (out.contains("error")) return jsonReply(404, out);
            return jsonReply(200, out);
        }

        auto u = AuthMiddleware::authenticate(ctx.auth(), token);
        if (!u) return jsonReply(401, jsonError(401, "Invalid or expired token."));
        auto r = ctx.supabase().update("profiles", "id=eq." + u->id, safe, token);
        auto body = SupabaseService::parseJsonSafe(r.body);
        if (!r.ok()) {
            return jsonReply(r.status > 0 ? r.status : 400, json{{"error", body.value("message", body.value("error", "Failed to update profile."))}});
        }
        if (body.is_array() && !body.empty()) return jsonReply(200, body[0]);
        // Fallback: return merged view
        auto prof = ctx.auth().profileForUser(u->id, token);
        if (prof.ok) return jsonReply(200, prof.data);
        return jsonReply(200, json{{"message","Profile updated."}});
    });
}

} // namespace zh


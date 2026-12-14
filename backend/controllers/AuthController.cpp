#include "routes/Routes.h"
#include "AppContext.h"
#include "middleware/AuthMiddleware.h"
#include "services/DemoStore.h"
#include "config/Env.h"
#include <iostream>
#include <algorithm>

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

void registerAuthRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app, "/api/health").methods(crow::HTTPMethod::Get)([](){
        return jsonReply(200, json{{"status","ok"},{"service","Zero Hunger C++ API"}});
    });

    CROW_ROUTE(app, "/api/config").methods(crow::HTTPMethod::Get)([&ctx](){
        bool configured = ctx.supabase().isConfigured();
        return jsonReply(200, json{
            {"supabase_configured",configured},
            {"supabase_url",configured ? ctx.supabase().url() : ""},
            {"mode",configured ? "supabase" : "demo"},
            {"demo_notice",configured ? "" : "Demo mode: data is fictional and resets when server restarts."},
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
        return jsonReply(200,json{{"id",u->id},{"email",u->email},{"role",u->role}});
    });
}

} // namespace zh


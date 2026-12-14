#include "AuthService.h"
#include "middleware/JwtVerifier.h"
#include "config/Env.h"
#include <iostream>

namespace zh {

static nlohmann::json errJson(const std::string& msg) { return nlohmann::json{{"error", msg}}; }

AuthService::Result AuthService::signUp(const std::string& email, const std::string& password, const std::string& role,
                                        const std::string& fullName, const nlohmann::json& extra) {
    Result r;
    if (role != "donor" && role != "receiver") {
        r.status = 400; r.error = "Public registration allows only donor or receiver roles."; r.data = errJson(r.error); return r;
    }
    nlohmann::json meta = extra;
    meta["role"] = role;
    meta["full_name"] = fullName;

    auto res = sb_.authSignUp(email, password, meta);
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    if (!res.ok()) {
        r.ok = false;
        r.error = r.data.value("msg", r.data.value("error_description", res.error.empty() ? "Sign up failed" : res.error));
        r.data = errJson(r.error);
        return r;
    }

    // If signup returned a user, create profile/role rows via PostgREST using the user's access token (if present).
    std::string userId = r.data.value("id", "");
    std::string accessToken = r.data.value("access_token", "");
    if (userId.empty() && r.data.contains("user") && r.data["user"].is_object()) {
        userId = r.data["user"].value("id", "");
    }

    if (!userId.empty()) {
        nlohmann::json profile = {
            {"id", userId}, {"role", role}, {"full_name", fullName}, {"email", email},
            {"phone", extra.value("phone","")}, {"city", extra.value("city","")},
            {"address", extra.value("address","")}, {"is_verified", false}, {"verification_status", "pending"}
        };
        auto pRes = sb_.insert("profiles", profile, accessToken);
        // ignore conflict errors (profile may already exist) but surface others in logs
        if (!pRes.ok()) {
            std::cerr << "[signup] profile insert status=" << pRes.status << " body=" << pRes.body << std::endl;
        }

        if (role == "donor") {
            nlohmann::json donor = {
                {"id", userId},
                {"business_name", extra.value("business_name", fullName)},
                {"owner_name", extra.value("owner_name", fullName)},
                {"business_category", extra.value("business_category", "Other")},
                {"business_description", extra.value("business_description", "")}
            };
            auto dRes = sb_.insert("donors", donor, accessToken);
            if (!dRes.ok()) std::cerr << "[signup] donor insert status=" << dRes.status << " body=" << dRes.body << std::endl;
        } else if (role == "receiver") {
            nlohmann::json rec = {
                {"id", userId},
                {"organization_name", extra.value("organization_name", fullName)},
                {"contact_person", extra.value("contact_person", fullName)},
                {"receiver_type", extra.value("receiver_type", "NGO")},
                {"description", extra.value("description", "")}
            };
            auto rr = sb_.insert("receivers", rec, accessToken);
            if (!rr.ok()) std::cerr << "[signup] receiver insert status=" << rr.status << " body=" << rr.body << std::endl;
        }
    }

    r.ok = true;
    r.data["role"] = role;
    r.data["message"] = "Registration successful. Please verify your email if required, then log in.";
    return r;
}

AuthService::Result AuthService::signIn(const std::string& email, const std::string& password) {
    Result r;
    auto res = sb_.authSignIn(email, password);
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    if (!res.ok()) {
        r.error = r.data.value("error_description", r.data.value("msg", "Login failed"));
        r.data = errJson(r.error);
        return r;
    }
    // Attach profile role
    std::string token = r.data.value("access_token", "");
    std::string userId;
    if (r.data.contains("user") && r.data["user"].is_object()) userId = r.data["user"].value("id", "");
    if (!token.empty() && !userId.empty()) {
        auto p = sb_.select("profiles", "id=eq." + userId + "&select=id,role,full_name,email,city,verification_status,is_verified", token);
        auto pj = SupabaseService::parseJsonSafe(p.body);
        if (p.ok() && pj.is_array() && !pj.empty()) {
            r.data["profile"] = pj[0];
            r.data["role"] = pj[0].value("role", "");
        }
    }
    r.ok = true;
    return r;
}

AuthService::Result AuthService::refresh(const std::string& refreshToken) {
    Result r;
    auto res = sb_.authRefresh(refreshToken);
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    r.ok = res.ok();
    if (!r.ok) r.error = r.data.value("error_description", "Refresh failed");
    return r;
}

AuthService::Result AuthService::getUser(const std::string& accessToken) {
    Result r;
    auto res = sb_.authGetUser(accessToken);
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    r.ok = res.ok();
    if (!r.ok) r.error = r.data.value("msg", "Invalid token");
    return r;
}

AuthService::Result AuthService::signOut(const std::string& accessToken) {
    Result r;
    auto res = sb_.authSignOut(accessToken);
    r.status = res.status;
    r.ok = res.ok() || res.status == 204;
    r.data = r.ok ? nlohmann::json{{"message","Logged out"}} : errJson("Logout failed");
    return r;
}

AuthService::Result AuthService::forgotPassword(const std::string& email, const std::string& redirectTo) {
    Result r;
    if (email.empty()) { r.status = 400; r.error = "Email is required."; r.data = errJson(r.error); return r; }
    auto res = sb_.authRecover(email, redirectTo);
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    // Supabase may return 200/{} even when email is not found (to avoid account enumeration).
    if (res.ok() || res.status == 200) {
        r.ok = true;
        r.status = 200;
        r.data = nlohmann::json{{"message","If an account exists for that email, a password reset link has been sent."}};
        return r;
    }
    r.error = r.data.value("error_description", r.data.value("msg", res.error.empty() ? "Unable to process password reset request." : res.error));
    r.data = errJson(r.error);
    return r;
}

AuthService::Result AuthService::resetPassword(const std::string& accessToken, const std::string& newPassword) {
    Result r;
    if (accessToken.empty()) { r.status = 401; r.error = "A valid reset session token is required."; r.data = errJson(r.error); return r; }
    if (newPassword.size() < 6) { r.status = 400; r.error = "Password must be at least 6 characters."; r.data = errJson(r.error); return r; }
    auto res = sb_.authUpdateUser(accessToken, nlohmann::json{{"password", newPassword}});
    r.status = res.status;
    r.data = SupabaseService::parseJsonSafe(res.body);
    if (!res.ok()) {
        r.error = r.data.value("error_description", r.data.value("msg", "Password reset failed. The reset link may have expired."));
        r.data = errJson(r.error);
        return r;
    }
    r.ok = true;
    r.data = nlohmann::json{{"message","Password updated successfully. You can now sign in with your new password."}};
    return r;
}

AuthService::Result AuthService::profileForUser(const std::string& userId, const std::string& accessToken) {
    Result r;
    if (userId.empty()) { r.status = 400; r.error = "Missing user id."; r.data = errJson(r.error); return r; }
    auto p = sb_.select("profiles", "id=eq." + userId + "&select=id,role,full_name,email,city,phone,verification_status,is_verified,created_at", accessToken);
    r.status = p.status;
    auto pj = SupabaseService::parseJsonSafe(p.body);
    if (p.ok() && pj.is_array() && !pj.empty()) {
        r.ok = true;
        r.data = pj[0];
        return r;
    }
    r.error = "Profile not found.";
    r.data = errJson(r.error);
    return r;
}

std::optional<AuthUser> AuthService::validateToken(const std::string& accessToken) {
    if (accessToken.empty()) return std::nullopt;

    AuthUser au;
    au.accessToken = accessToken;

    // Preferred: verify the HS256 signature locally using the project JWT secret.
    // This rejects forged/expired tokens without a network call.
    JwtVerifier verifier(Env::get("SUPABASE_JWT_SECRET", ""));
    auto claims = verifier.verify(accessToken);

    if (claims) {
        au.id = claims->sub;
        au.email = claims->email;
    } else if (verifier.configured()) {
        // A secret is configured but the token failed verification -> reject.
        return std::nullopt;
    } else {
        // No local secret: fall back to Supabase /auth/v1/user (Supabase verifies).
        auto u = getUser(accessToken);
        if (!u.ok) return std::nullopt;
        au.id = u.data.value("id", "");
        au.email = u.data.value("email", "");
        if (au.id.empty()) return std::nullopt;
    }

    if (au.id.empty()) return std::nullopt;

    // Fetch the authoritative application role from the profiles table.
    auto p = sb_.select("profiles", "id=eq." + au.id + "&select=role,full_name", accessToken);
    auto pj = SupabaseService::parseJsonSafe(p.body);
    if (p.ok() && pj.is_array() && !pj.empty()) {
        au.role = pj[0].value("role", "");
    } else if (claims && !claims->appRole.empty()) {
        au.role = claims->appRole;
    }

    return au;
}

} // namespace zh

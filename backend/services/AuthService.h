#pragma once
#include <string>
#include <optional>
#include <nlohmann/json.hpp>
#include "SupabaseService.h"

namespace zh {

struct AuthUser {
    std::string id;
    std::string email;
    std::string role;
    std::string accessToken;
};

class AuthService {
public:
    explicit AuthService(SupabaseService& sb) : sb_(sb) {}

    // Returns {ok, status, json}
    struct Result { bool ok=false; long status=0; nlohmann::json data; std::string error; };

    Result signUp(const std::string& email, const std::string& password, const std::string& role,
                  const std::string& fullName, const nlohmann::json& extra);
    Result signIn(const std::string& email, const std::string& password);
    Result refresh(const std::string& refreshToken);
    Result getUser(const std::string& accessToken);
    Result signOut(const std::string& accessToken);
    Result forgotPassword(const std::string& email, const std::string& redirectTo = "");
    Result resetPassword(const std::string& accessToken, const std::string& newPassword);
    Result profileForUser(const std::string& userId, const std::string& accessToken);

    // Validates token by calling Supabase /auth/v1/user and returns profile info.
    std::optional<AuthUser> validateToken(const std::string& accessToken);

private:
    SupabaseService& sb_;
};

} // namespace zh

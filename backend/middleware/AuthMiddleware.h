#pragma once
#include <string>
#include <optional>
#include "services/AuthService.h"

namespace zh {

class AuthMiddleware {
public:
    // Returns authenticated user or nullopt. Does NOT enforce role.
    static std::optional<AuthUser> authenticate(AuthService& auth, const std::string& bearerToken);
};

} // namespace zh

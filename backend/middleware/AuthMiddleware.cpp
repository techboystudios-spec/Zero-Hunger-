#include "AuthMiddleware.h"
#include <iostream>

namespace zh {

std::optional<AuthUser> AuthMiddleware::authenticate(AuthService& auth, const std::string& bearerToken) {
    if (bearerToken.empty()) return std::nullopt;
    return auth.validateToken(bearerToken);
}

} // namespace zh

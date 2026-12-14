#include "AppContext.h"
#include "config/Env.h"
#include <cctype>
#include <algorithm>

namespace zh {

AppContext::AppContext() : auth_(sb_), donations_(sb_) {
    demoMode_ = !sb_.isConfigured();
}

nlohmann::json jsonError(int status, const std::string& message) {
    return nlohmann::json{{"error", message}, {"status", status}};
}

bool hasRole(const std::optional<AuthUser>& user, const std::string& role) {
    return user.has_value() && user->role == role;
}

std::string bearerFromHeader(const std::string& h) {
    static const std::string prefix = "bearer ";
    if (h.size() < prefix.size()) return "";
    for (size_t i = 0; i < prefix.size(); ++i) {
        if ((char)std::tolower((unsigned char)h[i]) != prefix[i]) return "";
    }
    return h.substr(prefix.size());
}

} // namespace zh

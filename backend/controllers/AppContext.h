#pragma once
#include <string>
#include <nlohmann/json.hpp>
#include "middleware/AuthMiddleware.h"
#include "services/SupabaseService.h"
#include "services/AuthService.h"
#include "services/DonationService.h"
#include "services/MatchingService.h"

namespace zh {

class AppContext {
public:
    AppContext();
    SupabaseService& supabase() { return sb_; }
    AuthService& auth() { return auth_; }
    DonationService& donations() { return donations_; }
    bool demoMode() const { return demoMode_; }
    std::string demoToken() const { return demoToken_; }

private:
    SupabaseService sb_;
    AuthService auth_;
    DonationService donations_;
    bool demoMode_ = false;
    std::string demoToken_;
};

// Shared helpers used by controllers/main
nlohmann::json jsonError(int status, const std::string& message);
bool hasRole(const std::optional<AuthUser>& user, const std::string& role);
std::string bearerFromHeader(const std::string& authorizationHeader);

} // namespace zh

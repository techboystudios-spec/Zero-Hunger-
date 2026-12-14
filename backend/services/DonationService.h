#pragma once
#include <string>
#include <optional>
#include <nlohmann/json.hpp>
#include "SupabaseService.h"

namespace zh {

class DonationService {
public:
    explicit DonationService(SupabaseService& sb) : sb_(sb) {}

    struct Result { bool ok=false; long status=0; nlohmann::json data; std::string error; };

    // Donations
    Result listDonations(const std::string& token, const std::string& queryString = "");
    Result getDonation(const std::string& token, const std::string& id);
    Result myDonations(const std::string& token, const std::string& donorId);
    Result createDonation(const std::string& token, const std::string& donorId, const nlohmann::json& body);
    Result updateDonation(const std::string& token, const std::string& donorId, const std::string& donationId, const nlohmann::json& body);
    Result deleteDonation(const std::string& token, const std::string& donorId, const std::string& donationId, bool isAdmin=false);

    // Requests
    Result createRequest(const std::string& token, const std::string& receiverId, const nlohmann::json& body);
    Result myRequests(const std::string& token, const std::string& receiverId);
    Result requestsForDonation(const std::string& token, const std::string& donorId, const std::string& donationId);
    Result approveRequest(const std::string& token, const std::string& donorId, const std::string& requestId);
    Result rejectRequest(const std::string& token, const std::string& donorId, const std::string& requestId, const std::string& reason="");
    Result cancelRequest(const std::string& token, const std::string& receiverId, const std::string& requestId);
    Result confirmCollection(const std::string& token, const std::string& actorId, const std::string& requestId);

    // Admin / dashboard
    Result adminDashboard(const std::string& token);
    Result adminList(const std::string& token, const std::string& table, const std::string& select="*", const std::string& extra="");
    Result selectRequestsForDonor(const std::string& token, const std::string& donorId);
    Result adminVerifyUser(const std::string& token, const std::string& userId, const std::string& status);

private:
    SupabaseService& sb_;
    static nlohmann::json err(const std::string& msg) { return nlohmann::json{{"error", msg}}; }
};

} // namespace zh

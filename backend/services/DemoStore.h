#pragma once
#include <string>
#include <vector>
#include <unordered_map>
#include <nlohmann/json.hpp>

namespace zh {

// Local demo store used only when Supabase is not configured. Allows the UI to be exercised locally.
// Persists nothing to disk; it is clearly marked as DEMO in API responses.
class DemoStore {
public:
    static DemoStore& instance();

    nlohmann::json login(const std::string& email, const std::string& password);
    nlohmann::json registerUser(const std::string& role, const nlohmann::json& body);
    nlohmann::json listDonations(const std::string& query);
    nlohmann::json getDonation(const std::string& id);
    nlohmann::json createDonation(const std::string& donorId, const nlohmann::json& body);
    nlohmann::json updateDonation(const std::string& donorId, const std::string& id, const nlohmann::json& body);
    nlohmann::json deleteDonation(const std::string& donorId, const std::string& id, bool isAdmin=false);
    nlohmann::json myDonations(const std::string& donorId);
    nlohmann::json createRequest(const std::string& receiverId, const nlohmann::json& body);
    nlohmann::json myRequests(const std::string& receiverId);
    nlohmann::json donationRequests(const std::string& donorId, const std::string& donationId);
    nlohmann::json approveRequest(const std::string& donorId, const std::string& requestId);
    nlohmann::json rejectRequest(const std::string& donorId, const std::string& requestId, const std::string& reason);
    nlohmann::json cancelRequest(const std::string& receiverId, const std::string& requestId);
    nlohmann::json confirmCollection(const std::string& actorId, const std::string& requestId);
    nlohmann::json adminDashboard();
    nlohmann::json adminList(const std::string& table, const std::string& query);
    nlohmann::json verifyUser(const std::string& userId, const std::string& status);
    nlohmann::json adminUsers();
    nlohmann::json suspendUser(const std::string& userId);
    nlohmann::json notifications(const std::string& userId);
    nlohmann::json recommendations(const std::string& receiverId, const std::string& category, double quantity, std::string city);
    nlohmann::json publicStats();
    nlohmann::json publicDonations();
    nlohmann::json updateProfile(const std::string& userId, const nlohmann::json& body);
    nlohmann::json logout() { return nlohmann::json{{"message","Logged out (demo)"}}; }

private:
    DemoStore();
    void seed();
    nlohmann::json users_, donors_, receivers_, donations_, requests_, collections_, notifications_, logs_;
};

} // namespace zh

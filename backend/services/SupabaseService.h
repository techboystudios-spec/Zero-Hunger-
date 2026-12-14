#pragma once
#include <string>
#include <vector>
#include <optional>
#include <nlohmann/json.hpp>

namespace zh {

struct HttpResult {
    long status = 0;
    std::string body;
    std::string error;
    bool ok() const { return status >= 200 && status < 300 && error.empty(); }
};

class SupabaseService {
public:
    SupabaseService();

    bool isConfigured() const;
    std::string url() const { return baseUrl_; }
    std::string anonKey() const { return anonKey_; }

    // Low-level REST helpers (Supabase PostgREST / Auth)
    HttpResult request(const std::string& method,
                       const std::string& path,
                       const nlohmann::json& body = nullptr,
                       const std::string& bearerToken = "",
                       const std::vector<std::string>& extraHeaders = {},
                       bool useServiceRole = false) const;

    // Convenience DB helpers
    HttpResult select(const std::string& table, const std::string& query, const std::string& bearerToken = "") const;
    HttpResult insert(const std::string& table, const nlohmann::json& payload, const std::string& bearerToken = "", bool preferReturn = true) const;
    HttpResult update(const std::string& table, const std::string& filterQuery, const nlohmann::json& payload, const std::string& bearerToken = "") const;
    HttpResult remove(const std::string& table, const std::string& filterQuery, const std::string& bearerToken = "") const;
    HttpResult rpc(const std::string& functionName, const nlohmann::json& payload, const std::string& bearerToken = "") const;

    // Storage helpers
    // Upload raw bytes to a Supabase Storage bucket. Returns the storage JSON
    // response (contains Key, path, id when successful).
    HttpResult uploadBinary(const std::string& bucket, const std::string& objectPath,
                            const std::string& bytes, const std::string& contentType,
                            const std::string& bearerToken = "", bool useServiceRole = false) const;
    std::string publicUrl(const std::string& bucket, const std::string& objectPath) const;
    HttpResult removeObject(const std::string& bucket, const std::string& objectPath,
                           const std::string& bearerToken = "") const;

    // Auth endpoints (GoTrue)
    HttpResult authSignUp(const std::string& email, const std::string& password, const nlohmann::json& userMetadata = nlohmann::json::object());
    HttpResult authSignIn(const std::string& email, const std::string& password);
    HttpResult authRefresh(const std::string& refreshToken);
    HttpResult authGetUser(const std::string& accessToken);
    HttpResult authSignOut(const std::string& accessToken);
    HttpResult authRecover(const std::string& email, const std::string& redirectTo = "");
    HttpResult authUpdateUser(const std::string& accessToken, const nlohmann::json& attributes);

    static nlohmann::json parseJsonSafe(const std::string& body);

private:
    std::string baseUrl_;
    std::string anonKey_;
    std::string serviceRoleKey_;

    static size_t writeCallback(void* contents, size_t size, size_t nmemb, void* userp);
    std::vector<std::string> defaultHeaders(const std::string& bearerToken, bool useServiceRole, bool jsonContent) const;
};

} // namespace zh

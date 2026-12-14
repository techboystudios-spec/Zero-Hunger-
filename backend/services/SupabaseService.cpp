#include "SupabaseService.h"
#include "../config/Env.h"
#include <curl/curl.h>
#include <iostream>

namespace zh {

SupabaseService::SupabaseService() {
    baseUrl_ = Env::get("SUPABASE_URL", "");
    anonKey_ = Env::get("SUPABASE_ANON_KEY", "");
    serviceRoleKey_ = Env::get("SUPABASE_SERVICE_ROLE_KEY", "");
    // normalize trailing slash
    while (!baseUrl_.empty() && baseUrl_.back() == '/') baseUrl_.pop_back();
}

bool SupabaseService::isConfigured() const {
    return !baseUrl_.empty() && !anonKey_.empty() &&
           baseUrl_.find("YOUR_PROJECT_REF") == std::string::npos &&
           anonKey_.find("YOUR_SUPABASE") == std::string::npos;
}

size_t SupabaseService::writeCallback(void* contents, size_t size, size_t nmemb, void* userp) {
    size_t total = size * nmemb;
    auto* s = static_cast<std::string*>(userp);
    s->append(static_cast<char*>(contents), total);
    return total;
}

std::vector<std::string> SupabaseService::defaultHeaders(const std::string& bearerToken, bool useServiceRole, bool jsonContent) const {
    std::vector<std::string> headers;
    const std::string& key = (useServiceRole && !serviceRoleKey_.empty()) ? serviceRoleKey_ : anonKey_;
    headers.push_back("apikey: " + key);
    if (jsonContent) headers.push_back("Content-Type: application/json");
    headers.push_back("Accept: application/json");
    if (!bearerToken.empty()) {
        headers.push_back("Authorization: Bearer " + bearerToken);
    } else {
        // For PostgREST calls without user token, use key as bearer for anon/service context.
        headers.push_back("Authorization: Bearer " + key);
    }
    return headers;
}

HttpResult SupabaseService::request(const std::string& method,
                                    const std::string& path,
                                    const nlohmann::json& body,
                                    const std::string& bearerToken,
                                    const std::vector<std::string>& extraHeaders,
                                    bool useServiceRole) const {
    HttpResult r;
    if (!isConfigured()) {
        r.status = 0;
        r.error = "Supabase is not configured (.env missing SUPABASE_URL/SUPABASE_ANON_KEY).";
        return r;
    }

    CURL* curl = curl_easy_init();
    if (!curl) { r.error = "Failed to init curl"; return r; }

    std::string fullUrl = baseUrl_ + path;
    std::string response;
    std::string bodyStr;
    bool hasBody = !body.is_null() && !(body.is_discarded());
    if (hasBody) bodyStr = body.dump();

    struct curl_slist* headerList = nullptr;
    auto headers = defaultHeaders(bearerToken, useServiceRole, hasBody);
    for (auto& h : headers) headerList = curl_slist_append(headerList, h.c_str());
    for (auto& h : extraHeaders) headerList = curl_slist_append(headerList, h.c_str());

    curl_easy_setopt(curl, CURLOPT_URL, fullUrl.c_str());
    curl_easy_setopt(curl, CURLOPT_CUSTOMREQUEST, method.c_str());
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headerList);
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, writeCallback);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &response);
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 20L);
    curl_easy_setopt(curl, CURLOPT_FOLLOWLOCATION, 1L);
    // Use system/Schannel or OpenSSL CA bundle as available; on Windows with curl+Schannel this is fine.
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYHOST, 2L);

    if (hasBody) {
        curl_easy_setopt(curl, CURLOPT_POSTFIELDS, bodyStr.c_str());
        curl_easy_setopt(curl, CURLOPT_POSTFIELDSIZE, (long)bodyStr.size());
    }

    CURLcode code = curl_easy_perform(curl);
    if (code != CURLE_OK) {
        r.error = curl_easy_strerror(code);
        r.status = 0;
    } else {
        curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &r.status);
        r.body = response;
    }

    curl_slist_free_all(headerList);
    curl_easy_cleanup(curl);
    return r;
}

HttpResult SupabaseService::select(const std::string& table, const std::string& query, const std::string& bearerToken) const {
    return request("GET", "/rest/v1/" + table + (query.empty() ? "" : ("?" + query)), nullptr, bearerToken);
}

HttpResult SupabaseService::insert(const std::string& table, const nlohmann::json& payload, const std::string& bearerToken, bool preferReturn) const {
    std::vector<std::string> extra;
    if (preferReturn) extra.push_back("Prefer: return=representation");
    return request("POST", "/rest/v1/" + table, payload, bearerToken, extra);
}

HttpResult SupabaseService::update(const std::string& table, const std::string& filterQuery, const nlohmann::json& payload, const std::string& bearerToken) const {
    return request("PATCH", "/rest/v1/" + table + "?" + filterQuery, payload, bearerToken, {"Prefer: return=representation"});
}

HttpResult SupabaseService::remove(const std::string& table, const std::string& filterQuery, const std::string& bearerToken) const {
    return request("DELETE", "/rest/v1/" + table + "?" + filterQuery, nullptr, bearerToken, {"Prefer: return=representation"});
}

HttpResult SupabaseService::rpc(const std::string& functionName, const nlohmann::json& payload, const std::string& bearerToken) const {
    return request("POST", "/rest/v1/rpc/" + functionName, payload, bearerToken);
}

HttpResult SupabaseService::uploadBinary(const std::string& bucket, const std::string& objectPath,
                                         const std::string& bytes, const std::string& contentType,
                                         const std::string& bearerToken, bool useServiceRole) const {
    HttpResult r;
    if (!isConfigured()) { r.error = "Supabase is not configured."; return r; }

    CURL* curl = curl_easy_init();
    if (!curl) { r.error = "Failed to init curl"; return r; }

    std::string url = baseUrl_ + "/storage/v1/object/" + bucket + "/" + objectPath;
    std::string response;

    curl_slist* headers = nullptr;
    const std::string& key = (useServiceRole && !serviceRoleKey_.empty()) ? serviceRoleKey_ : anonKey_;
    headers = curl_slist_append(headers, ("apikey: " + key).c_str());
    headers = curl_slist_append(headers, ("Authorization: Bearer " + (bearerToken.empty() ? key : bearerToken)).c_str());
    headers = curl_slist_append(headers, ("Content-Type: " + (contentType.empty() ? "application/octet-stream" : contentType)).c_str());
    headers = curl_slist_append(headers, "x-upsert: true");

    curl_easy_setopt(curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(curl, CURLOPT_CUSTOMREQUEST, "POST");
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, bytes.data());
    curl_easy_setopt(curl, CURLOPT_POSTFIELDSIZE, (long)bytes.size());
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, writeCallback);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &response);
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 30L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYPEER, 1L);
    curl_easy_setopt(curl, CURLOPT_SSL_VERIFYHOST, 2L);

    CURLcode code = curl_easy_perform(curl);
    if (code != CURLE_OK) { r.error = curl_easy_strerror(code); r.status = 0; }
    else { curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &r.status); r.body = response; }

    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    return r;
}

std::string SupabaseService::publicUrl(const std::string& bucket, const std::string& objectPath) const {
    if (!isConfigured()) return "";
    return baseUrl_ + "/storage/v1/object/public/" + bucket + "/" + objectPath;
}

HttpResult SupabaseService::removeObject(const std::string& bucket, const std::string& objectPath,
                                        const std::string& bearerToken) const {
    return request("DELETE", "/storage/v1/object/" + bucket + "/" + objectPath, nullptr, bearerToken);
}

HttpResult SupabaseService::authSignUp(const std::string& email, const std::string& password, const nlohmann::json& userMetadata) {
    nlohmann::json body = {{"email", email}, {"password", password}, {"data", userMetadata}};
    return request("POST", "/auth/v1/signup", body, "");
}

HttpResult SupabaseService::authSignIn(const std::string& email, const std::string& password) {
    nlohmann::json body = {{"email", email}, {"password", password}};
    return request("POST", "/auth/v1/token?grant_type=password", body, "");
}

HttpResult SupabaseService::authRefresh(const std::string& refreshToken) {
    nlohmann::json body = {{"refresh_token", refreshToken}};
    return request("POST", "/auth/v1/token?grant_type=refresh_token", body, "");
}

HttpResult SupabaseService::authGetUser(const std::string& accessToken) {
    return request("GET", "/auth/v1/user", nullptr, accessToken);
}

HttpResult SupabaseService::authSignOut(const std::string& accessToken) {
    return request("POST", "/auth/v1/logout", nlohmann::json::object(), accessToken);
}

HttpResult SupabaseService::authRecover(const std::string& email, const std::string& redirectTo) {
    nlohmann::json body = {{"email", email}};
    if (!redirectTo.empty()) body["redirect_to"] = redirectTo;
    // GoTrue recover endpoint sends a password reset email when SMTP is configured.
    return request("POST", "/auth/v1/recover", body, "");
}

HttpResult SupabaseService::authUpdateUser(const std::string& accessToken, const nlohmann::json& attributes) {
    // GoTrue user update requires the user's access token.
    return request("PUT", "/auth/v1/user", attributes, accessToken);
}

nlohmann::json SupabaseService::parseJsonSafe(const std::string& body) {
    try { return nlohmann::json::parse(body); }
    catch (...) { return nlohmann::json::object(); }
}

} // namespace zh

#pragma once
#include <string>
#include <ctime>
#include <optional>
#include <openssl/hmac.h>
#include <openssl/evp.h>
#include "nlohmann/json.hpp"

namespace zh {

// Lightweight HS256 JWT verifier for Supabase access tokens.
// Supabase signs JWTs with the project JWT secret (HS256). Verifying locally
// avoids a network round-trip and rejects tampered tokens before any DB call.
class JwtVerifier {
public:
    struct Claims {
        std::string sub;      // user id
        std::string email;
        std::string role;     // 'authenticated', 'service_role', or app role in app_metadata
        std::string appRole;  // custom role from app_metadata
        long long exp = 0;
        long long iat = 0;
    };

    explicit JwtVerifier(std::string secret) : secret_(std::move(secret)) {}

    bool configured() const { return !secret_.empty(); }

    std::optional<Claims> verify(const std::string& token) const {
        if (!configured()) return std::nullopt;
        size_t p1 = token.find('.');
        if (p1 == std::string::npos) return std::nullopt;
        size_t p2 = token.find('.', p1 + 1);
        if (p2 == std::string::npos) return std::nullopt;

        std::string h64 = token.substr(0, p1);
        std::string b64 = token.substr(p1 + 1, p2 - p1 - 1);
        std::string s64 = token.substr(p2 + 1);

        std::string headerStr = base64UrlDecode(h64);
        std::string payloadStr = base64UrlDecode(b64);
        std::vector<unsigned char> sig = base64UrlDecodeBytes(s64);
        if (headerStr.empty() || payloadStr.empty() || sig.empty()) return std::nullopt;

        json header, payload;
        try { header = json::parse(headerStr); payload = json::parse(payloadStr); }
        catch (...) { return std::nullopt; }

        if (header.value("alg", "") != "HS256" || header.value("typ", "JWT") != "JWT") return std::nullopt;

        std::string signingInput = h64 + "." + b64;
        std::vector<unsigned char> expected(EVP_MAX_MD_SIZE);
        unsigned int len = 0;
        HMAC(EVP_sha256(), secret_.data(), (int)secret_.size(),
             reinterpret_cast<const unsigned char*>(signingInput.data()), signingInput.size(),
             expected.data(), &len);
        expected.resize(len);

        if (!constantTimeEqual(expected, sig)) return std::nullopt;

        long long now = (long long)std::time(nullptr);
        Claims c;
        c.exp = payload.value("exp", 0LL);
        c.iat = payload.value("iat", 0LL);
        if (c.exp > 0 && now >= c.exp) return std::nullopt; // expired
        if (c.iat > 0 && c.iat > now + 60) return std::nullopt; // issued in the future (small clock skew)

        c.sub = payload.value("sub", "");
        if (c.sub.empty()) return std::nullopt;
        c.email = payload.value("email", "");
        c.role = payload.value("role", "");
        if (payload.contains("app_metadata") && payload["app_metadata"].is_object()) {
            c.appRole = payload["app_metadata"].value("role", "");
        }
        return c;
    }

private:
    using json = nlohmann::json;
    std::string secret_;

    static std::string base64UrlDecode(const std::string& in) {
        auto bytes = base64UrlDecodeBytes(in);
        return std::string(bytes.begin(), bytes.end());
    }

    static std::vector<unsigned char> base64UrlDecodeBytes(const std::string& in) {
        std::string s;
        s.reserve(in.size() + 4);
        for (char c : in) {
            if (c == '-') s += '+';
            else if (c == '_') s += '/';
            else if (c != '=') s += c;
        }
        while (s.size() % 4) s += '=';

        std::vector<unsigned char> out((s.size() / 4) * 3 + 2);
        int len = EVP_DecodeBlock(out.data(), reinterpret_cast<const unsigned char*>(s.data()), (int)s.size());
        if (len < 0) return {};
        // EVP_DecodeBlock includes padding bytes in the count; strip them.
        size_t real = 0;
        for (size_t i = 0; i < s.size(); ++i) { if (s[i] == '=') break; ++real; }
        size_t decoded = (real * 3) / 4;
        if (decoded > out.size()) decoded = out.size();
        out.resize(decoded);
        return out;
    }

    static bool constantTimeEqual(const std::vector<unsigned char>& a, const std::vector<unsigned char>& b) {
        if (a.size() != b.size()) return false;
        volatile unsigned char diff = 0;
        for (size_t i = 0; i < a.size(); ++i) diff |= (a[i] ^ b[i]);
        return diff == 0;
    }
};

} // namespace zh

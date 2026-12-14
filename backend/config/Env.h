#pragma once
#include <string>
#include <unordered_map>

namespace zh {

class Env {
public:
    static void loadDotEnv(const std::string& path = ".env");
    static std::string get(const std::string& key, const std::string& fallback = "");
    static int getInt(const std::string& key, int fallback = 0);
    static bool has(const std::string& key);

private:
    static std::unordered_map<std::string, std::string>& values();
    static std::string trim(const std::string& s);
};

} // namespace zh

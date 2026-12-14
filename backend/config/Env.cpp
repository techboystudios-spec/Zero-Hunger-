#include "Env.h"
#include <fstream>
#include <sstream>
#include <cstdlib>
#include <algorithm>

namespace zh {

std::unordered_map<std::string, std::string>& Env::values() {
    static std::unordered_map<std::string, std::string> v;
    return v;
}

std::string Env::trim(const std::string& s) {
    size_t a = s.find_first_not_of(" \t\r\n");
    if (a == std::string::npos) return "";
    size_t b = s.find_last_not_of(" \t\r\n");
    return s.substr(a, b - a + 1);
}

void Env::loadDotEnv(const std::string& path) {
    std::ifstream f(path);
    if (!f.is_open()) return;
    std::string line;
    while (std::getline(f, line)) {
        line = trim(line);
        if (line.empty() || line[0] == '#') continue;
        auto eq = line.find('=');
        if (eq == std::string::npos) continue;
        std::string key = trim(line.substr(0, eq));
        std::string val = trim(line.substr(eq + 1));
        if (!val.empty() && ((val.front() == '"' && val.back() == '"') || (val.front() == '\'' && val.back() == '\''))) {
            val = val.substr(1, val.size() - 2);
        }
        if (!key.empty()) values()[key] = val;
    }
}

std::string Env::get(const std::string& key, const std::string& fallback) {
    // Real environment wins over .env
    if (const char* envp = std::getenv(key.c_str())) {
        std::string v = envp;
        if (!v.empty()) return v;
    }
    auto it = values().find(key);
    if (it != values().end() && !it->second.empty()) return it->second;
    return fallback;
}

int Env::getInt(const std::string& key, int fallback) {
    std::string v = get(key, "");
    if (v.empty()) return fallback;
    try { return std::stoi(v); } catch (...) { return fallback; }
}

bool Env::has(const std::string& key) {
    return !get(key, "").empty();
}

} // namespace zh

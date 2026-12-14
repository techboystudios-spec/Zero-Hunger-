#include "MatchingService.h"
#include <cmath>
#include <algorithm>
#include <cctype>
#include <ctime>
#include <sstream>
#include <iomanip>

namespace zh {

static std::string lower(std::string s) {
    std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c){ return (char)std::tolower(c); });
    return s;
}

long long MatchingService::parseIsoToEpoch(const std::string& iso) {
    // Minimal ISO8601 parser: YYYY-MM-DDTHH:MM:SS (Z or +00:00 tolerated by ignoring tz for demo)
    if (iso.size() < 19) return 0;
    std::tm tm{};
    try {
        tm.tm_year = std::stoi(iso.substr(0,4)) - 1900;
        tm.tm_mon  = std::stoi(iso.substr(5,2)) - 1;
        tm.tm_mday = std::stoi(iso.substr(8,2));
        tm.tm_hour = std::stoi(iso.substr(11,2));
        tm.tm_min  = std::stoi(iso.substr(14,2));
        tm.tm_sec  = std::stoi(iso.substr(17,2));
    } catch (...) { return 0; }
    // _mkgmtime is Windows-specific; fallback to mktime (local) for demo.
#ifdef _WIN32
    return (long long)_mkgmtime(&tm);
#else
    return (long long)timegm(&tm);
#endif
}

double MatchingService::score(const DonationRecord& d,
                              const std::string& desiredCategory,
                              double neededQuantity,
                              const std::string& receiverCity,
                              long long nowEpoch) {
    if (d.remainingQuantity <= 0) return 0.0;
    if (d.expiryEpoch > 0 && d.expiryEpoch <= nowEpoch) return 0.0; // expired
    if (d.status == "expired" || d.status == "withdrawn" || d.status == "completed") return 0.0;

    // Category compatibility (30%)
    double categoryScore = 0.0;
    if (desiredCategory.empty()) categoryScore = 0.7; // neutral if no preference
    else if (lower(d.category) == lower(desiredCategory)) categoryScore = 1.0;
    else categoryScore = 0.2;

    // Location compatibility (25%) - simple city match / sample graph distance proxy
    double locationScore = 0.0;
    if (receiverCity.empty()) locationScore = 0.5;
    else if (lower(d.city) == lower(receiverCity)) locationScore = 1.0;
    else {
        // sample proximity: Islamabad <-> Rawalpindi close, Lahore farther
        std::string dc = lower(d.city), rc = lower(receiverCity);
        bool twin = ( (dc=="islamabad"&&rc=="rawalpindi") || (dc=="rawalpindi"&&rc=="islamabad") );
        locationScore = twin ? 0.7 : 0.2;
    }

    // Expiry urgency (25%) - sooner expiry gets higher score, but not expired
    double urgencyScore = 0.5;
    if (d.expiryEpoch > 0 && nowEpoch > 0) {
        double hoursLeft = double(d.expiryEpoch - nowEpoch) / 3600.0;
        if (hoursLeft <= 0) return 0.0;
        // 0-6h => 1.0, 6-24h => 0.8, 24-72h => 0.5, >72h => 0.3
        if (hoursLeft <= 6) urgencyScore = 1.0;
        else if (hoursLeft <= 24) urgencyScore = 0.8;
        else if (hoursLeft <= 72) urgencyScore = 0.5;
        else urgencyScore = 0.3;
    }

    // Quantity compatibility (20%)
    double quantityScore = 0.5;
    if (neededQuantity <= 0) quantityScore = 0.7;
    else if (d.remainingQuantity >= neededQuantity) {
        double ratio = neededQuantity / d.remainingQuantity; // closer to 1 is a tighter fit
        quantityScore = 0.7 + 0.3 * std::min(1.0, ratio); // 0.7..1.0
    } else {
        // partial fulfillment possible
        quantityScore = 0.2 + 0.5 * (d.remainingQuantity / neededQuantity);
    }

    double total = 0.30 * categoryScore + 0.25 * locationScore + 0.25 * urgencyScore + 0.20 * quantityScore;
    return std::round(total * 1000.0) / 1000.0; // 0..1
}

nlohmann::json MatchingService::explainScore(const DonationRecord& d, double scoreVal,
                                             double categoryScore, double locationScore,
                                             double urgencyScore, double quantityScore) {
    return {
        {"donation_id", d.id},
        {"food_name", d.foodName},
        {"total_score", scoreVal},
        {"weights", {{"category",0.30},{"location",0.25},{"expiry_urgency",0.25},{"quantity",0.20}}},
        {"components", {{"category",categoryScore},{"location",locationScore},{"expiry_urgency",urgencyScore},{"quantity",quantityScore}}},
        {"time_complexity", "O(n) to score n candidate donations (plus O(n log n) if sorted by score)"},
        {"space_complexity", "O(n) for the candidate/result list"}
    };
}

Graph MatchingService::buildSampleLocationGraph() {
    Graph g;
    // Sample/demo distances (km, fictional/approximate for demonstration only)
    g.addEdge("Islamabad", "Rawalpindi", 15.0);
    g.addEdge("Rawalpindi", "Lahore", 375.0);
    g.addEdge("Islamabad", "Lahore", 380.0);
    // donors/receivers as nodes connected to their cities
    g.addEdge("Donor:GreenLeaf(Islamabad)", "Islamabad", 2.0);
    g.addEdge("Donor:CityBakery(Rawalpindi)", "Rawalpindi", 3.0);
    g.addEdge("Donor:LahoreHarvest(Lahore)", "Lahore", 4.0);
    g.addEdge("Receiver:HopeKitchen(Islamabad)", "Islamabad", 3.0);
    g.addEdge("Receiver:CareCenter(Rawalpindi)", "Rawalpindi", 2.0);
    g.addEdge("Receiver:BrightOrphanage(Lahore)", "Lahore", 5.0);
    return g;
}

} // namespace zh

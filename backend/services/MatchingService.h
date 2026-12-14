#pragma once
#include <string>
#include <vector>
#include <nlohmann/json.hpp>
#include "../algorithms/LinkedList.h"
#include "../algorithms/HashTable.h"
#include "../algorithms/PriorityQueue.h"
#include "../algorithms/Graph.h"

namespace zh {

struct DonationRecord {
    std::string id;
    std::string donorId;
    std::string donorName;
    std::string foodName;
    std::string category;
    double quantity = 0;
    double remainingQuantity = 0;
    std::string unit = "servings";
    std::string city;
    std::string pickupAddress;
    std::string expiryIso;      // safe_collection_deadline
    long long expiryEpoch = 0;  // for priority
    std::string status;
    std::string storage;
    std::string allergens;
};

class MatchingService {
public:
    // Score a donation for a receiver. Higher = better match.
    // Weights: category 30%, location 25%, expiry urgency 25%, quantity 20%
    static double score(const DonationRecord& d,
                        const std::string& desiredCategory,
                        double neededQuantity,
                        const std::string& receiverCity,
                        long long nowEpoch);

    static nlohmann::json explainScore(const DonationRecord& d, double scoreVal,
                                       double categoryScore, double locationScore,
                                       double urgencyScore, double quantityScore);

    // Build demo graph of cities/donors/receivers for Dijkstra/BFS/DFS demonstration.
    static Graph buildSampleLocationGraph();

    static long long parseIsoToEpoch(const std::string& iso);
};

} // namespace zh

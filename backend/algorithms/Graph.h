#pragma once
#include <string>
#include <vector>
#include <unordered_map>
#include <queue>
#include <stack>
#include <limits>
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <iostream>

namespace zh {

// Graph using adjacency list. Supports unweighted BFS/DFS and weighted Dijkstra.
// For the Zero Hunger demo, vertices represent donors/receivers/locations and edges represent routes.
class Graph {
public:
    struct Edge {
        std::string to;
        double weight; // distance/cost (sample km). Use 1.0 for unweighted.
    };

    void addVertex(const std::string& id) {
        if (adj_.find(id) == adj_.end()) {
            adj_[id] = {};
            order_.push_back(id);
        }
    }

    bool hasVertex(const std::string& id) const {
        return adj_.find(id) != adj_.end();
    }

    void addEdge(const std::string& from, const std::string& to, double weight = 1.0, bool undirected = true) {
        if (weight < 0) throw std::runtime_error("Dijkstra requires non-negative edge weights");
        addVertex(from);
        addVertex(to);
        adj_[from].push_back({to, weight});
        if (undirected) adj_[to].push_back({from, weight});
    }

    const std::vector<std::string>& vertices() const { return order_; }

    std::vector<Edge> neighbors(const std::string& id) const {
        auto it = adj_.find(id);
        if (it == adj_.end()) return {};
        return it->second;
    }

    std::vector<std::string> bfs(const std::string& start) const {
        std::vector<std::string> visitedOrder;
        if (!hasVertex(start)) return visitedOrder;
        std::unordered_map<std::string, bool> seen;
        std::queue<std::string> q;
        seen[start] = true;
        q.push(start);
        while (!q.empty()) {
            std::string cur = q.front(); q.pop();
            visitedOrder.push_back(cur);
            // iterate in insertion/order-stable manner by following adjacency list
            auto it = adj_.find(cur);
            if (it == adj_.end()) continue;
            for (const auto& e : it->second) {
                if (!seen[e.to]) {
                    seen[e.to] = true;
                    q.push(e.to);
                }
            }
        }
        return visitedOrder;
    }

    std::vector<std::string> dfs(const std::string& start) const {
        std::vector<std::string> visitedOrder;
        if (!hasVertex(start)) return visitedOrder;
        std::unordered_map<std::string, bool> seen;
        std::vector<std::string> stack;
        stack.push_back(start);
        while (!stack.empty()) {
            std::string cur = stack.back(); stack.pop_back();
            if (seen[cur]) continue;
            seen[cur] = true;
            visitedOrder.push_back(cur);
            // push neighbors in reverse so first neighbor is visited first
            auto it = adj_.find(cur);
            if (it == adj_.end()) continue;
            const auto& ns = it->second;
            for (int i = static_cast<int>(ns.size()) - 1; i >= 0; --i) {
                if (!seen[ns[i].to]) stack.push_back(ns[i].to);
            }
        }
        return visitedOrder;
    }

    struct DijkstraResult {
        std::unordered_map<std::string, double> distance;
        std::unordered_map<std::string, std::string> previous;
        std::vector<std::string> path;
        double totalDistance = std::numeric_limits<double>::infinity();
        bool reachable = false;
    };

    DijkstraResult dijkstra(const std::string& start, const std::string& target = "") const {
        DijkstraResult r;
        if (!hasVertex(start)) return r;
        const double INF = std::numeric_limits<double>::infinity();
        for (const auto& v : order_) { r.distance[v] = INF; }
        r.distance[start] = 0.0;

        using P = std::pair<double, std::string>; // (dist, node)
        std::priority_queue<P, std::vector<P>, std::greater<P>> pq;
        pq.push({0.0, start});

        while (!pq.empty()) {
            auto [dist, u] = pq.top(); pq.pop();
            if (dist > r.distance[u]) continue;
            if (!target.empty() && u == target) break;
            auto it = adj_.find(u);
            if (it == adj_.end()) continue;
            for (const auto& e : it->second) {
                double nd = dist + e.weight;
                if (nd < r.distance[e.to]) {
                    r.distance[e.to] = nd;
                    r.previous[e.to] = u;
                    pq.push({nd, e.to});
                }
            }
        }

        if (!target.empty()) {
            if (r.distance.find(target) != r.distance.end() && r.distance[target] < INF) {
                r.reachable = true;
                r.totalDistance = r.distance[target];
                std::string cur = target;
                while (true) {
                    r.path.push_back(cur);
                    if (cur == start) break;
                    auto pit = r.previous.find(cur);
                    if (pit == r.previous.end()) { r.path.clear(); r.reachable = false; r.totalDistance = INF; break; }
                    cur = pit->second;
                }
                std::reverse(r.path.begin(), r.path.end());
            }
        }
        return r;
    }

    void display(std::ostream& os) const {
        for (const auto& v : order_) {
            os << v << ": ";
            auto it = adj_.find(v);
            if (it != adj_.end()) {
                for (size_t i = 0; i < it->second.size(); ++i) {
                    os << "(" << it->second[i].to << ", w=" << it->second[i].weight << ")";
                    if (i + 1 < it->second.size()) os << " ";
                }
            }
            os << "\n";
        }
    }

private:
    std::unordered_map<std::string, std::vector<Edge>> adj_;
    std::vector<std::string> order_; // preserve insertion order for stable demos
};

} // namespace zh

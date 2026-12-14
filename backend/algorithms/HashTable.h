#pragma once
#include <vector>
#include <list>
#include <string>
#include <functional>
#include <optional>
#include <utility>
#include <iostream>

namespace zh {

// Hash table with separate chaining.
// KeyHash maps Key -> size_t. KeyEqual compares keys.
template <typename K, typename V, typename KeyHash = std::hash<K>, typename KeyEqual = std::equal_to<K>>
class HashTable {
public:
    struct Entry {
        K key;
        V value;
    };

    explicit HashTable(size_t bucketCount = 16) : buckets_(bucketCount), size_(0) {}

    void insert(const K& key, const V& value) {
        size_t idx = indexFor(key);
        for (auto& e : buckets_[idx]) {
            if (KeyEqual{}(e.key, key)) { e.value = value; return; } // update existing
        }
        buckets_[idx].push_back({key, value});
        ++size_;
    }

    V* search(const K& key) {
        size_t idx = indexFor(key);
        for (auto& e : buckets_[idx]) {
            if (KeyEqual{}(e.key, key)) return &e.value;
        }
        return nullptr;
    }

    const V* search(const K& key) const {
        size_t idx = indexFor(key);
        for (auto& e : buckets_[idx]) {
            if (KeyEqual{}(e.key, key)) return &e.value;
        }
        return nullptr;
    }

    bool remove(const K& key) {
        size_t idx = indexFor(key);
        for (auto it = buckets_[idx].begin(); it != buckets_[idx].end(); ++it) {
            if (KeyEqual{}(it->key, key)) { buckets_[idx].erase(it); --size_; return true; }
        }
        return false;
    }

    bool update(const K& key, const V& value) {
        V* found = search(key);
        if (!found) return false;
        *found = value;
        return true;
    }

    size_t size() const { return size_; }
    size_t bucketCount() const { return buckets_.size(); }

    const std::vector<std::list<Entry>>& buckets() const { return buckets_; }

    void display(std::ostream& os) const {
        for (size_t i = 0; i < buckets_.size(); ++i) {
            os << "[" << i << "]: ";
            bool first = true;
            for (auto& e : buckets_[i]) {
                if (!first) os << " -> ";
                os << "(" << e.key << ":" << e.value << ")";
                first = false;
            }
            os << "\n";
        }
    }

private:
    std::vector<std::list<Entry>> buckets_;
    size_t size_;

    size_t indexFor(const K& key) const {
        return KeyHash{}(key) % buckets_.size();
    }
};

} // namespace zh

#include <iostream>
#include <string>
#include <vector>
#include <cassert>
#include <sstream>
#include "LinkedList.h"
#include "Queue.h"
#include "PriorityQueue.h"
#include "HashTable.h"
#include "Sorting.h"
#include "Searching.h"
#include "Graph.h"
#include "Stack.h"

using namespace zh;

static int passed = 0, failed = 0;
#define TEST(name, cond) do { if (cond) { ++passed; std::cout << "[PASS] " << name << "\n"; } else { ++failed; std::cout << "[FAIL] " << name << "\n"; } } while(0)

struct DonationItem {
    std::string id; std::string name; int expiryMinutes; int quantity;
};

static void testLinkedList() {
    std::cout << "\n== LinkedList ==\n";
    LinkedList<int> list;
    list.insertBack(10); list.insertBack(20); list.insertFront(5);
    TEST("size after inserts", list.size() == 3);
    auto *found = list.search([](const int& v){ return v == 20; });
    TEST("search finds 20", found && *found == 20);
    bool updated = list.updateFirst([](const int& v){ return v == 10; }, 15);
    TEST("update works", updated && *list.search([](const int& v){ return v == 15; }) == 15);
    bool removed = list.removeFirst([](const int& v){ return v == 5; });
    TEST("remove works", removed && list.size() == 2);
    std::ostringstream oss; list.display(oss);
    TEST("display not empty", oss.str().find("15") != std::string::npos);
}

static void testQueue() {
    std::cout << "\n== Queue ==\n";
    Queue<std::string> q;
    TEST("empty initially", q.isEmpty());
    q.enqueue("req1"); q.enqueue("req2"); q.enqueue("req3");
    TEST("size 3", q.size() == 3);
    TEST("peek front", q.peek() == "req1");
    std::string a = q.dequeue();
    TEST("fifo dequeue", a == "req1" && q.peek() == "req2");
    q.dequeue(); q.dequeue();
    TEST("empty after dequeues", q.isEmpty());
    bool threw = false;
    try { q.dequeue(); } catch (...) { threw = true; }
    TEST("underflow throws", threw);
}

static void testPriorityQueue() {
    std::cout << "\n== PriorityQueue (min-heap by expiry) ==\n";
    auto cmp = [](const DonationItem& a, const DonationItem& b){ return a.expiryMinutes < b.expiryMinutes; };
    PriorityQueue<DonationItem, decltype(cmp)> pq(cmp);
    pq.insert({"d1","Biryani",120,10});
    pq.insert({"d2","Bread",30,5});
    pq.insert({"d3","Fruit",60,8});
    TEST("peek min expiry", pq.peek().id == "d2");
    auto first = pq.extractMin();
    auto second = pq.extractMin();
    auto third = pq.extractMin();
    TEST("extract order by urgency", first.id == "d2" && second.id == "d3" && third.id == "d1");
    TEST("empty after extracts", pq.empty());
}

static void testHashTable() {
    std::cout << "\n== HashTable ==\n";
    HashTable<std::string, std::string> ht(8);
    ht.insert("u1", "admin");
    ht.insert("u2", "donor");
    ht.insert("u3", "receiver");
    TEST("search hit", ht.search("u2") && *ht.search("u2") == "donor");
    TEST("search miss", ht.search("nope") == nullptr);
    ht.update("u2", "donor-verified");
    TEST("update", *ht.search("u2") == "donor-verified");
    bool removed = ht.remove("u1");
    TEST("remove", removed && ht.search("u1") == nullptr);
    TEST("size after ops", ht.size() == 2);
}

static void testSorting() {
    std::cout << "\n== Sorting ==\n";
    std::vector<int> base = {5,2,9,1,5,6};
    std::vector<int> a = base, b = base, c = base;
    Sorting::mergeSort(a);
    Sorting::quickSort(b);
    Sorting::insertionSort(c);
    std::vector<int> expected = {1,2,5,5,6,9};
    TEST("merge sort", a == expected);
    TEST("quick sort", b == expected);
    TEST("insertion sort", c == expected);
    // expiry sort (struct)
    std::vector<DonationItem> donations = { {"1","A",90,1},{"2","B",15,1},{"3","C",45,1} };
    Sorting::mergeSort(donations, [](const DonationItem& x, const DonationItem& y){ return x.expiryMinutes < y.expiryMinutes; });
    TEST("merge sort by expiry", donations[0].id=="2" && donations[1].id=="3" && donations[2].id=="1");
}

static void testSearching() {
    std::cout << "\n== Searching ==\n";
    std::vector<int> arr = {9,4,7,1,3};
    TEST("linear found", Searching::linearSearch(arr, 7) == 2);
    TEST("linear not found", Searching::linearSearch(arr, 99) == -1);
    std::vector<int> sorted = {1,3,4,7,9};
    TEST("binary found", Searching::binarySearch(sorted, 7) == 3);
    TEST("binary not found", Searching::binarySearch(sorted, 8) == -1);
    TEST("binary first", Searching::binarySearch(sorted, 1) == 0);
}

static void testGraph() {
    std::cout << "\n== Graph ==\n";
    Graph g;
    g.addEdge("DonorA", "Hub", 2.0);
    g.addEdge("Hub", "ReceiverX", 3.0);
    g.addEdge("DonorA", "ReceiverX", 10.0);
    g.addEdge("Hub", "ReceiverY", 4.0);
    auto bfs = g.bfs("DonorA");
    TEST("bfs visits start first", !bfs.empty() && bfs[0] == "DonorA");
    TEST("bfs reaches all", bfs.size() == 4);
    auto dfs = g.dfs("DonorA");
    TEST("dfs visits start first", !dfs.empty() && dfs[0] == "DonorA");
    TEST("dfs reaches all", dfs.size() == 4);
    auto dij = g.dijkstra("DonorA", "ReceiverX");
    TEST("dijkstra reachable", dij.reachable);
    TEST("dijkstra shortest distance", dij.totalDistance == 5.0);
    TEST("dijkstra path", dij.path.size() == 3 && dij.path[0]=="DonorA" && dij.path[1]=="Hub" && dij.path[2]=="ReceiverX");
}

static void testStack() {
    std::cout << "\n== Stack ==\n";
    Stack<std::string> s;
    s.push("create_donation");
    s.push("approve_request");
    s.push("verify_user");
    TEST("peek", s.peek() == "verify_user");
    std::string p = s.pop();
    TEST("pop LIFO", p == "verify_user" && s.peek() == "approve_request");
    s.pop(); s.pop();
    TEST("empty", s.isEmpty());
}

int main() {
    std::cout << "Zero Hunger DSA unit tests\n";
    testLinkedList();
    testQueue();
    testPriorityQueue();
    testHashTable();
    testSorting();
    testSearching();
    testGraph();
    testStack();
    std::cout << "\n=== RESULTS: " << passed << " passed, " << failed << " failed ===\n";
    return failed == 0 ? 0 : 1;
}

#pragma once
#include <stdexcept>
#include <functional>
#include <iostream>

namespace zh {

// Queue implemented using linked nodes (FIFO).
template <typename T>
class Queue {
public:
    struct Node {
        T data;
        Node* next;
        explicit Node(const T& v): data(v), next(nullptr) {}
    };

    Queue(): front_(nullptr), rear_(nullptr), size_(0) {}
    ~Queue() { clear(); }
    Queue(const Queue&) = delete;
    Queue& operator=(const Queue&) = delete;

    void enqueue(const T& value) {
        Node* n = new Node(value);
        if (!rear_) {
            front_ = rear_ = n;
        } else {
            rear_->next = n;
            rear_ = n;
        }
        ++size_;
    }

    T dequeue() {
        if (!front_) throw std::runtime_error("Queue underflow: dequeue on empty queue");
        Node* n = front_;
        T value = n->data;
        front_ = front_->next;
        if (!front_) rear_ = nullptr;
        delete n;
        --size_;
        return value;
    }

    T& peek() {
        if (!front_) throw std::runtime_error("Queue is empty");
        return front_->data;
    }
    const T& peek() const {
        if (!front_) throw std::runtime_error("Queue is empty");
        return front_->data;
    }

    bool isEmpty() const { return front_ == nullptr; }
    size_t size() const { return size_; }

    template <typename Fn>
    void traverse(Fn fn) const {
        Node* cur = front_;
        while (cur) { fn(cur->data); cur = cur->next; }
    }

    void display(std::ostream& os) const {
        os << "FRONT <- ";
        Node* cur = front_;
        while (cur) { os << cur->data; if (cur->next) os << " <- "; cur = cur->next; }
        os << " <- REAR";
    }

    void clear() {
        while (front_) { Node* n = front_; front_ = front_->next; delete n; }
        rear_ = nullptr; size_ = 0;
    }

private:
    Node* front_;
    Node* rear_;
    size_t size_;
};

} // namespace zh

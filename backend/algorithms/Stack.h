#pragma once
#include <stdexcept>
#include <iostream>
#include <vector>

namespace zh {

template <typename T>
class Stack {
public:
    struct Node {
        T data;
        Node* next;
        explicit Node(const T& v): data(v), next(nullptr) {}
    };

    Stack(): top_(nullptr), size_(0) {}
    ~Stack() { clear(); }
    Stack(const Stack&) = delete;
    Stack& operator=(const Stack&) = delete;

    void push(const T& value) {
        Node* n = new Node(value);
        n->next = top_;
        top_ = n;
        ++size_;
    }

    T pop() {
        if (!top_) throw std::runtime_error("Stack underflow: pop on empty stack");
        Node* n = top_;
        T val = n->data;
        top_ = top_->next;
        delete n;
        --size_;
        return val;
    }

    T& peek() {
        if (!top_) throw std::runtime_error("Stack is empty");
        return top_->data;
    }
    const T& peek() const {
        if (!top_) throw std::runtime_error("Stack is empty");
        return top_->data;
    }

    bool isEmpty() const { return top_ == nullptr; }
    size_t size() const { return size_; }

    template <typename Fn>
    void traverse(Fn fn) const { // top to bottom
        Node* cur = top_;
        while (cur) { fn(cur->data); cur = cur->next; }
    }

    void display(std::ostream& os) const {
        os << "TOP -> ";
        Node* cur = top_;
        while (cur) { os << cur->data; if (cur->next) os << " -> "; cur = cur->next; }
        os << " -> BOTTOM";
    }

    void clear() {
        while (top_) { Node* n = top_; top_ = top_->next; delete n; }
        size_ = 0;
    }

private:
    Node* top_;
    size_t size_;
};

} // namespace zh

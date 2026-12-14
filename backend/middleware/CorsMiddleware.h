#pragma once
#include "crow_all.h"
#include "config/Env.h"

// Global middleware: adds CORS headers to EVERY response, including Crow's
// automatic 204 OPTIONS preflight responses (which bypass route handlers).
struct CorsMiddleware {
    struct context {};

    void before_handle(crow::request& /*req*/, crow::response& /*res*/, context& /*ctx*/) {}

    void after_handle(crow::request& /*req*/, crow::response& res, context& /*ctx*/) {
        res.add_header("Access-Control-Allow-Origin", zh::Env::get("FRONTEND_ORIGIN", "*"));
        res.add_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        res.add_header("Access-Control-Allow-Headers", "Content-Type, Authorization, apikey");
    }
};

using ZeroHungerApp = crow::App<CorsMiddleware>;

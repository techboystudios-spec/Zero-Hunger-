#include "routes/Routes.h"
#include "controllers/AppContext.h"
#include "config/Env.h"
#include <curl/curl.h>
#include <iostream>
#include <filesystem>
#include <string>
#include <vector>
#include <algorithm>

int main(int argc, char** argv) {
    auto envPath = (argc > 1) ? std::string(argv[1]) : std::string(".env");
    zh::Env::loadDotEnv(envPath);
    curl_global_init(CURL_GLOBAL_DEFAULT);
    std::cout << "Zero Hunger C++ API starting...\n";
    zh::AppContext ctx;
    if (ctx.demoMode()) {
        std::cout << "[INFO] Supabase not configured -> DEMO MODE (fictional sample data, no persistence).\n";
        std::cout << "[INFO] Copy .env.example to .env and add Supabase values for real persistence.\n";
    } else {
        std::cout << "[INFO] Supabase configured -> connected to " << ctx.supabase().url() << "\n";
    }
    ZeroHungerApp app;
    // CORS headers are added in jsonRes()/auth helpers; no global after_handle in this Crow version.
    zh::registerAuthRoutes(app, ctx);
    zh::registerPublicRoutes(app, ctx);
    zh::registerAdminRoutes(app, ctx);
    zh::registerDonorRoutes(app, ctx);
    zh::registerReceiverRoutes(app, ctx);
    zh::registerDsaRoutes(app, ctx);
   int port = zh::Env::getInt(
    "PORT",
    zh::Env::getInt("APP_PORT", 8080)
);
    std::cout << "Listening on http://localhost:" << port << "\n";
app.bindaddr("0.0.0.0")
   .port(port)
   .multithreaded()
   .run();
    
    curl_global_cleanup();
    return 0;
}




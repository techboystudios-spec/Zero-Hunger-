#pragma once
#include "crow_all.h"
#include "middleware/CorsMiddleware.h"
#include "AppContext.h"

namespace zh {
void registerAuthRoutes(ZeroHungerApp& app, AppContext& ctx);
void registerAdminRoutes(ZeroHungerApp& app, AppContext& ctx);
void registerDonorRoutes(ZeroHungerApp& app, AppContext& ctx);
void registerReceiverRoutes(ZeroHungerApp& app, AppContext& ctx);
void registerDsaRoutes(ZeroHungerApp& app, AppContext& ctx);
void registerPublicRoutes(ZeroHungerApp& app, AppContext& ctx);
} // namespace zh

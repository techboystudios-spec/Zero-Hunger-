cmake_minimum_required(VERSION 3.16)
project(ZeroHunger VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

if (WIN32)
  add_definitions(-DWIN32_LEAN_AND_MEAN -DNOMINMAX)
endif()

# Crow is header-only in our setup (crow_all.h). nlohmann-json and asio are header-only packages.
find_package(CURL REQUIRED)
find_package(OpenSSL REQUIRED)

add_executable(zero_hunger_server
  backend/main.cpp
  backend/config/Env.cpp
  backend/services/SupabaseService.cpp
  backend/services/AuthService.cpp
  backend/services/DonationService.cpp
  backend/services/MatchingService.cpp
  backend/services/DemoStore.cpp
  backend/controllers/AuthController.cpp
  backend/middleware/AuthMiddleware.cpp
  backend/controllers/AppContext.cpp
  backend/routes/ApiRoutes.cpp
)

# Include root (so "backend/..." works) plus short aliases used in headers.
target_include_directories(zero_hunger_server PRIVATE
  "${CMAKE_CURRENT_SOURCE_DIR}"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/config"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/routes"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/controllers"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/services"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/models"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/middleware"
  "${CMAKE_CURRENT_SOURCE_DIR}/backend/algorithms"
)

target_link_libraries(zero_hunger_server PRIVATE CURL::libcurl OpenSSL::SSL OpenSSL::Crypto)

if (MINGW)
  target_link_libraries(zero_hunger_server PRIVATE ws2_32 mswsock)
endif()

# DSA unit tests (standalone executable)
add_executable(dsa_tests tests/dsa_tests.cpp)
target_include_directories(dsa_tests PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/backend/algorithms")

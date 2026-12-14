#include "routes/Routes.h"
#include "controllers/AppContext.h"
#include "config/Env.h"
#include <openssl/evp.h>
#include "middleware/AuthMiddleware.h"
#include "services/DemoStore.h"
#include <algorithm>
#include <cctype>
#include <sstream>
#include <vector>
#include <unordered_map>
#include <queue>
#include <stack>
#include <limits>
#include <cmath>
#include "services/MatchingService.h"
#include "algorithms/LinkedList.h"
#include "algorithms/Queue.h"
#include "algorithms/PriorityQueue.h"
#include "algorithms/HashTable.h"
#include "algorithms/Sorting.h"
#include "algorithms/Searching.h"
#include "algorithms/Graph.h"
#include "algorithms/Stack.h"

using json = nlohmann::json;
namespace zh {

static json bodyJson(const crow::request& req) { try { return json::parse(req.body); } catch(...) { return json::object(); } }
static std::string lower(std::string s) { std::transform(s.begin(),s.end(),s.begin(),[](unsigned char c){return (char)std::tolower(c);}); return s; }
static std::string qsOf(const crow::request& req) { auto it = req.raw_url.find('?'); return it==std::string::npos ? "" : req.raw_url.substr(it+1); }

// Base64 decoder for the photo-upload endpoint (browser sends data URLs as base64).
static std::string base64Decode(std::string s) {
    std::string clean;
    for (char c : s) { if (c == '-') clean += '+'; else if (c == '_') clean += '/'; else if (c != '=' && c != '\n' && c != '\r') clean += c; }
    while (clean.size() % 4) clean += '=';
    std::vector<unsigned char> out((clean.size() / 4) * 3 + 4);
    int len = EVP_DecodeBlock(out.data(), reinterpret_cast<const unsigned char*>(clean.data()), (int)clean.size());
    if (len < 0) return "";
    size_t real = 0; for (size_t i = 0; i < clean.size(); ++i) { if (clean[i] == '=') break; ++real; }
    size_t decoded = (real * 3) / 4; if (decoded > out.size()) decoded = out.size();
    return std::string(out.begin(), out.begin() + decoded);
}

static crow::response jsonRes(int code, const json& j) {
    // CORS headers are added globally by CorsMiddleware.
    crow::response r(code, j.dump());
    r.add_header("Content-Type","application/json");
    return r;
}

static std::optional<AuthUser> authUser(AppContext& ctx, const crow::request& req) {
    std::string token = bearerFromHeader(req.get_header_value("Authorization"));
    if (ctx.demoMode()) {
        if (token.rfind("demo-token-",0)!=0) return std::nullopt;
        AuthUser u; u.id=token.substr(11); u.accessToken=token; u.email="demo@zerohunger.local";
        for (auto& p : DemoStore::instance().adminList("profiles","")) if (p.value("id","")==u.id) { u.role=p.value("role",""); u.email=p.value("email",u.email); break; }
        return u;
    }
    return AuthMiddleware::authenticate(ctx.auth(), token);
}

static json sanitizePublicDonation(const json& d) {
    // Only fields that are safe to show publicly. Never expose pickup_address, donor contact,
    // receiver info, notes, or donor_id.
    return json{
        {"id", d.value("id", "")},
        {"food_name", d.value("food_name", "")},
        {"category", d.value("category", "")},
        {"city", d.value("city", "")},
        {"quantity", d.value("quantity", 0.0)},
        {"remaining_quantity", d.value("remaining_quantity", 0.0)},
        {"unit", d.value("quantity_unit", d.value("unit", ""))},
        {"image_url", d.value("image_url", "")},
        {"safe_collection_deadline", d.value("safe_collection_deadline", "")},
        {"status", d.value("status", "")}
    };
}

void registerDonorRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app,"/api/donor/dashboard").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u) return jsonRes(401,jsonError(401,"Authentication required.")); if(u->role!="donor") return jsonRes(403,jsonError(403,"Donor access required."));
        json donations; json requests=json::array(); long long active=0,pending=0,approved=0,completed=0,totalQty=0; long long reqCount=0;
        if(ctx.demoMode()){ donations=DemoStore::instance().myDonations(u->id); for(auto&d:donations){ std::string s=d.value("status",""); if(s=="available"||s=="partially_reserved")active++; if(s=="completed")completed++; totalQty+= (long long)d.value("quantity",0.0); } for(auto&d:donations){ auto rs=DemoStore::instance().donationRequests(u->id,d.value("id","")); if(rs.is_array())for(auto&r:rs){ requests.push_back(r); reqCount++; std::string st=r.value("status",""); if(st=="pending")pending++; if(st=="approved")approved++; } } }
        else { auto r=ctx.donations().myDonations(u->accessToken,u->id); donations=r.ok&&r.data.is_array()?r.data:json::array(); for(auto&d:donations){std::string s=d.value("status","");if(s=="available"||s=="partially_reserved")active++;if(s=="completed")completed++;totalQty+=(long long)d.value("quantity",0.0);} auto rr=ctx.donations().selectRequestsForDonor(u->accessToken,u->id); if(rr.ok&&rr.data.is_array()){requests=rr.data;reqCount=requests.size();for(auto&r:requests){std::string st=r.value("status","");if(st=="pending")pending++;if(st=="approved")approved++;}} }
        return jsonRes(200,{{"total_donations",donations.size()},{"active_donations",active},{"pending_requests",pending},{"approved_requests",approved},{"completed_donations",completed},{"total_food_distributed",totalQty},{"requests",requests},{"recent_donations",donations},{"demo",ctx.demoMode()}});
    });

    CROW_ROUTE(app,"/api/donations/my").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="donor") return jsonRes(403,jsonError(403,"Donor access required."));
        if(ctx.demoMode()) return jsonRes(200,DemoStore::instance().myDonations(u->id));
        auto r=ctx.donations().myDonations(u->accessToken,u->id); return jsonRes(r.ok?200:400,r.data);
    });

    CROW_ROUTE(app,"/api/donations").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u) return jsonRes(401,jsonError(401,"Authentication required.")); if(u->role!="receiver"&&u->role!="admin") return jsonRes(403,jsonError(403,"Receiver access required."));
        std::string qs=qsOf(req); if(ctx.demoMode()) return jsonRes(200,DemoStore::instance().listDonations(qs)); auto r=ctx.donations().listDonations(u->accessToken,qs); return jsonRes(r.ok?200:400,r.data);
    });

    CROW_ROUTE(app,"/api/donations/<string>").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u) return jsonRes(401,jsonError(401,"Authentication required.")); if(ctx.demoMode()){json d=DemoStore::instance().getDonation(id);return jsonRes(d.empty()?404:200,d);} auto r=ctx.donations().getDonation(u->accessToken,id);return jsonRes(r.ok?200:404,r.data);
    });

    CROW_ROUTE(app,"/api/donations").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="donor") return jsonRes(403,jsonError(403,"Donor access required.")); json b=bodyJson(req); if(ctx.demoMode()){json d=DemoStore::instance().createDonation(u->id,b);return jsonRes(d.contains("error")?400:201,d);} auto r=ctx.donations().createDonation(u->accessToken,u->id,b);return jsonRes(r.ok?201:r.status,r.data);
    });

    CROW_ROUTE(app,"/api/donations/<string>").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u||u->role!="donor") return jsonRes(403,jsonError(403,"Donor access required.")); json b=bodyJson(req); if(ctx.demoMode()){json d=DemoStore::instance().updateDonation(u->id,id,b);return jsonRes(d.contains("error")?403:200,d);} auto r=ctx.donations().updateDonation(u->accessToken,u->id,id,b);return jsonRes(r.ok?200:400,r.data);
    });

    CROW_ROUTE(app,"/api/donations/<string>").methods(crow::HTTPMethod::Delete)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u) return jsonRes(401,jsonError(401,"Authentication required.")); bool admin=u->role=="admin"; if(!admin&&u->role!="donor")return jsonRes(403,jsonError(403,"Not authorized.")); if(ctx.demoMode()){json d=DemoStore::instance().deleteDonation(u->id,id,admin);return jsonRes(d.contains("error")?403:200,d);} auto r=ctx.donations().deleteDonation(u->accessToken,u->id,id,admin);return jsonRes(r.ok?200:400,r.data);
    });

    CROW_ROUTE(app,"/api/donations/<string>/requests").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u||u->role!="donor")return jsonRes(403,jsonError(403,"Donor access required.")); if(ctx.demoMode()){json r=DemoStore::instance().donationRequests(u->id,id);return jsonRes(r.contains("error")?403:200,r);} auto r=ctx.donations().requestsForDonation(u->accessToken,u->id,id);return jsonRes(r.ok?200:403,r.data);
    });

    // Photo upload to Supabase Storage. Browser sends { file_name, content_type, base64 }.
    CROW_ROUTE(app,"/api/upload").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="donor")return jsonRes(403,jsonError(403,"Donor access required."));
        json b=bodyJson(req);
        std::string fileName=b.value("file_name","photo.jpg");
        std::string contentType=b.value("content_type","image/jpeg");
        std::string content=b.value("base64","");
        if(content.empty()) return jsonRes(400,jsonError(400,"base64 content is required."));
        std::string bytes=base64Decode(content);
        if(bytes.empty()) return jsonRes(400,jsonError(400,"Invalid base64 content."));
        if(bytes.size()>5*1024*1024) return jsonRes(413,jsonError(413,"File too large (max 5 MB)."));
        // Sanitize object path: donor id + timestamp + sanitized name
        std::string safe;
        for(char c:fileName){ if(std::isalnum((unsigned char)c)||c=='.'||c=='_'||c=='-') safe+=c; }
        if(safe.empty()) safe="photo.jpg";
        std::string objectPath=u->id+"/"+std::to_string(std::time(nullptr))+"-"+safe;
        if(ctx.demoMode()) return jsonRes(200,json{{"demo",true},{"path",objectPath},{"url","demo://"+objectPath},{"message","Demo mode: file was not actually stored."}});
        auto r=ctx.supabase().uploadBinary("donation-photos",objectPath,bytes,contentType,u->accessToken);
        if(!r.ok()) return jsonRes(400,jsonError(400,"Upload failed: "+r.error+" "+r.body));
        return jsonRes(201,json{{"path",objectPath},{"url",ctx.supabase().publicUrl("donation-photos",objectPath)}});
    });
}

void registerReceiverRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app,"/api/receiver/dashboard").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="receiver")return jsonRes(403,jsonError(403,"Receiver access required.")); json reqs; long long available=0,submitted=0,approved=0,rejected=0,completed=0,total=0; if(ctx.demoMode()){reqs=DemoStore::instance().myRequests(u->id);for(auto&r:reqs){std::string s=r.value("status","");if(s=="pending")submitted++;if(s=="approved")approved++;if(s=="rejected")rejected++;if(s=="collected")completed++;total+=(long long)r.value("approved_quantity",r.value("requested_quantity",0.0));}auto d=DemoStore::instance().listDonations("");available=d.size();} else {auto a=ctx.donations().listDonations(u->accessToken);available=a.ok&&a.data.is_array()?a.data.size():0;auto rr=ctx.donations().myRequests(u->accessToken,u->id);reqs=rr.ok&&rr.data.is_array()?rr.data:json::array();for(auto&r:reqs){std::string s=r.value("status","");if(s=="pending")submitted++;if(s=="approved")approved++;if(s=="rejected")rejected++;if(s=="collected")completed++;total+=(long long)r.value("approved_quantity",r.value("requested_quantity",0.0));}} return jsonRes(200,{{"available_donations",available},{"submitted_requests",submitted},{"approved_requests",approved},{"rejected_requests",rejected},{"completed_collections",completed},{"total_food_received",total},{"requests",reqs},{"demo",ctx.demoMode()}});
    });

    CROW_ROUTE(app,"/api/requests").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="receiver")return jsonRes(403,jsonError(403,"Receiver access required.")); json b=bodyJson(req); if(ctx.demoMode()){json r=DemoStore::instance().createRequest(u->id,b);return jsonRes(r.contains("error")?400:201,r);} auto r=ctx.donations().createRequest(u->accessToken,u->id,b);return jsonRes(r.ok?201:r.status,r.data);
    });
    CROW_ROUTE(app,"/api/requests/my").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){auto u=authUser(ctx,req);if(!u||u->role!="receiver")return jsonRes(403,jsonError(403,"Receiver access required."));if(ctx.demoMode())return jsonRes(200,DemoStore::instance().myRequests(u->id));auto r=ctx.donations().myRequests(u->accessToken,u->id);return jsonRes(r.ok?200:400,r.data);});
    CROW_ROUTE(app,"/api/requests/<string>/approve").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){auto u=authUser(ctx,req);if(!u||u->role!="donor")return jsonRes(403,jsonError(403,"Donor access required."));if(ctx.demoMode()){json r=DemoStore::instance().approveRequest(u->id,id);return jsonRes(r.contains("error")?400:200,r);}auto r=ctx.donations().approveRequest(u->accessToken,u->id,id);return jsonRes(r.ok?200:400,r.data);});
    CROW_ROUTE(app,"/api/requests/<string>/reject").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){auto u=authUser(ctx,req);if(!u||u->role!="donor")return jsonRes(403,jsonError(403,"Donor access required."));json b=bodyJson(req);if(ctx.demoMode()){json r=DemoStore::instance().rejectRequest(u->id,id,b.value("reason",""));return jsonRes(r.contains("error")?400:200,r);}auto r=ctx.donations().rejectRequest(u->accessToken,u->id,id,b.value("reason",""));return jsonRes(r.ok?200:400,r.data);});
    // Receiver cancels own pending request.
    CROW_ROUTE(app,"/api/requests/<string>/cancel").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u||u->role!="receiver") return jsonRes(403,jsonError(403,"Receiver access required."));
        if(ctx.demoMode()){ json r=DemoStore::instance().cancelRequest(u->id,id); return jsonRes(r.contains("error")?400:200,r); }
        auto r=ctx.donations().cancelRequest(u->accessToken,u->id,id); return jsonRes(r.ok?200:r.status,r.data);
    });
    CROW_ROUTE(app,"/api/requests/<string>/confirm-collection").methods(crow::HTTPMethod::Post)([&ctx](const crow::request& req,std::string id){auto u=authUser(ctx,req);if(!u)return jsonRes(401,jsonError(401,"Authentication required."));if(ctx.demoMode()){json r=DemoStore::instance().confirmCollection(u->id,id);return jsonRes(r.contains("error")?400:200,r);}auto r=ctx.donations().confirmCollection(u->accessToken,u->id,id);return jsonRes(r.ok?200:400,r.data);});
    CROW_ROUTE(app,"/api/recommendations").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){auto u=authUser(ctx,req);if(!u||u->role!="receiver")return jsonRes(403,jsonError(403,"Receiver access required."));std::string qs=qsOf(req);std::string cat, city;double qty=0;auto parseParam=[&](const std::string&key)->std::string{auto p=qs.find(key+"=");if(p==std::string::npos)return"";auto v=qs.substr(p+key.size()+1);auto a=v.find('&');if(a!=std::string::npos)v=v.substr(0,a);return v;};cat=parseParam("category");city=parseParam("city");try{qty=std::stod(parseParam("quantity"));}catch(...){qty=0;}if(ctx.demoMode())return jsonRes(200,json{{"recommendations",DemoStore::instance().recommendations(u->id,cat,qty,city)},{"algorithm","Weighted score: category 30%, location 25%, expiry urgency 25%, quantity 20%"},{"time_complexity","O(n log n) including sort"},{"space_complexity","O(n)"},{"demo",true}});json list=ctx.donations().listDonations(u->accessToken).data;std::vector<std::pair<double,json>> scored;long long now=std::time(nullptr);if(list.is_array())for(auto&d:list){DonationRecord rec;rec.id=d.value("id","");rec.foodName=d.value("food_name","");rec.category=d.value("category","");rec.remainingQuantity=d.value("remaining_quantity",0.0);rec.city=d.value("city","");rec.expiryEpoch=MatchingService::parseIsoToEpoch(d.value("safe_collection_deadline",""));rec.status=d.value("status","");double s=MatchingService::score(rec,cat,qty,city,now);if(s>0)scored.push_back({s,d});}Sorting::quickSort(scored,[](auto&a,auto&b){return a.first>b.first;});json out=json::array();for(auto&p:scored){auto d=p.second;d["match_score"]=p.first;out.push_back(d);}return jsonRes(200,json{{"recommendations",out},{"algorithm","Weighted score: category 30%, location 25%, expiry urgency 25%, quantity 20%"},{"time_complexity","O(n log n) including sort"},{"space_complexity","O(n)"},{"demo",ctx.demoMode()}});});
    CROW_ROUTE(app,"/api/notifications").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){auto u=authUser(ctx,req);if(!u)return jsonRes(401,jsonError(401,"Authentication required."));if(ctx.demoMode())return jsonRes(200,DemoStore::instance().notifications(u->id));auto r=ctx.donations().adminList(u->accessToken,"notifications","*","user_id=eq."+u->id+"&order=created_at.desc");return jsonRes(r.ok?200:400,r.data);});
}

void registerAdminRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app,"/api/admin/dashboard").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){auto u=authUser(ctx,req);if(!u||u->role!="admin")return jsonRes(403,jsonError(403,"Admin access required."));json d;if(ctx.demoMode())d=DemoStore::instance().adminDashboard();else{auto r=ctx.donations().adminDashboard(u->accessToken);d=r.data;}d["demo"]=ctx.demoMode();return jsonRes(200,d);});
    auto adminListHandler = [&ctx](const crow::request& req, const std::string& table, const std::string& select){
        auto u=authUser(ctx,req);if(!u||u->role!="admin")return jsonRes(403,jsonError(403,"Admin access required."));
        std::string qs=qsOf(req);
        if(ctx.demoMode())return jsonRes(200,DemoStore::instance().adminList(table,qs));
        auto r=ctx.donations().adminList(u->accessToken,table,select,qs);return jsonRes(r.ok?200:400,r.data);
    };
    CROW_ROUTE(app,"/api/admin/donors").methods(crow::HTTPMethod::Get)([adminListHandler](const crow::request& req){return adminListHandler(req,"donors","*,profiles(full_name,email,phone,city,verification_status,is_verified)");});
    CROW_ROUTE(app,"/api/admin/receivers").methods(crow::HTTPMethod::Get)([adminListHandler](const crow::request& req){return adminListHandler(req,"receivers","*,profiles(full_name,email,phone,city,verification_status,is_verified)");});
    CROW_ROUTE(app,"/api/admin/donations").methods(crow::HTTPMethod::Get)([adminListHandler](const crow::request& req){return adminListHandler(req,"donations","*,donors(business_name)");});
    CROW_ROUTE(app,"/api/admin/requests").methods(crow::HTTPMethod::Get)([adminListHandler](const crow::request& req){return adminListHandler(req,"donation_requests","*,donations(food_name),receivers(organization_name)");});
    CROW_ROUTE(app,"/api/admin/activity").methods(crow::HTTPMethod::Get)([adminListHandler](const crow::request& req){return adminListHandler(req,"activity_logs","*");});

    // Safe user list for admin UI (no secrets).
    CROW_ROUTE(app,"/api/admin/users").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="admin") return jsonRes(403,jsonError(403,"Admin access required."));
        if(ctx.demoMode()) return jsonRes(200, json{{"items", DemoStore::instance().adminUsers()}, {"demo", true}});
        auto r = ctx.donations().adminList(u->accessToken, "profiles", "id,role,full_name,email,city,phone,verification_status,is_verified,created_at", "order=created_at.desc");
        return jsonRes(r.ok?200:400, json{{"items", r.ok&&r.data.is_array()?r.data:json::array()}, {"demo", false}, {"error", r.ok?"":r.error}});
    });

    CROW_ROUTE(app,"/api/admin/users/<string>/verify").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req);if(!u||u->role!="admin")return jsonRes(403,jsonError(403,"Admin access required."));
        json b=bodyJson(req);std::string st=b.value("status","approved");
        if(ctx.demoMode())return jsonRes(200,DemoStore::instance().verifyUser(id,st));
        auto r=ctx.donations().adminVerifyUser(u->accessToken,id,st);return jsonRes(r.ok?200:400,r.data);
    });

    // Suspend user (admin-only). Uses the same profile verification fields for simplicity.
    CROW_ROUTE(app,"/api/admin/users/<string>/suspend").methods(crow::HTTPMethod::Put)([&ctx](const crow::request& req,std::string id){
        auto u=authUser(ctx,req); if(!u||u->role!="admin") return jsonRes(403,jsonError(403,"Admin access required."));
        if(ctx.demoMode()) return jsonRes(200, DemoStore::instance().suspendUser(id));
        // Server-side admin check already done; update profile status.
        json p = {{"verification_status","suspended"},{"is_verified",false}};
        auto r = ctx.supabase().update("profiles","id=eq."+id, p, u->accessToken);
        if(!r.ok()) {
            auto err = SupabaseService::parseJsonSafe(r.body);
            return jsonRes(400, json{{"error", err.value("message", err.value("error", r.error.empty()?"Failed to suspend user.":r.error))}});
        }
        // Best-effort audit log.
        ctx.supabase().insert("activity_logs", {{"actor_id",u->id},{"actor_role","admin"},{"action","suspend_user"},{"entity_type","profile"},{"entity_id",id},{"details",{{"status","suspended"}}}}, u->accessToken, false);
        auto body = SupabaseService::parseJsonSafe(r.body);
        return jsonRes(200, json{{"message","User suspended."},{"user", body.is_array() && !body.empty() ? body[0] : json::object()},{"demo",false}});
    });

    // No disputes table is required yet; return a clear empty response (no fabricated disputes).
    CROW_ROUTE(app,"/api/admin/disputes").methods(crow::HTTPMethod::Get)([&ctx](const crow::request& req){
        auto u=authUser(ctx,req); if(!u||u->role!="admin") return jsonRes(403,jsonError(403,"Admin access required."));
        return jsonRes(200, json{{"items", json::array()}, {"demo", ctx.demoMode()}, {"message","No disputes table is configured yet."}});
    });
}

void registerDsaRoutes(ZeroHungerApp& app, AppContext& ctx) {
    CROW_ROUTE(app,"/api/dsa/algorithms").methods(crow::HTTPMethod::Get)([](const crow::request&){return jsonRes(200,json{{"algorithms",json::array({"linked_list","queue","priority_queue","hash_table","sorting","searching","graph_bfs","graph_dfs","graph_dijkstra","stack"})}});});
    auto explain=[](const std::string&name,const json&input,const json&output,const std::string&tc,const std::string&sc,const std::string&steps){return json{{"algorithm",name},{"input",input},{"output",output},{"steps",steps},{"time_complexity",tc},{"space_complexity",sc}};};
    auto numsFrom=[](const json&b){std::vector<int> v;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])try{v.push_back(x.get<int>());}catch(...){v.push_back(0);}return v;};
    auto joinInts=[](const std::vector<int>&v){std::ostringstream o;o<<"[";for(size_t i=0;i<v.size();++i){o<<v[i];if(i+1<v.size())o<<",";}o<<"]";return o.str();};

    CROW_ROUTE(app,"/api/dsa/linked-list/insert").methods(crow::HTTPMethod::Post)([explain,numsFrom](const crow::request& req){json b=bodyJson(req);LinkedList<int> l;auto v=numsFrom(b);for(int x:v)l.insertBack(x);int val=b.value("value",0);std::string at=b.value("position","back");if(at=="front")l.insertFront(val);else l.insertBack(val);std::ostringstream o;l.display(o);std::string steps="1) Start at head. 2) Traverse to insertion point. 3) Link new node. 4) Update head/tail if needed.";if(at=="front")steps="1) Allocate new node. 2) Point its next to current head. 3) Update head to new node.";return jsonRes(200,explain("Singly Linked List - Insert",b,json{{"list",o.str()},{"size",l.size()}},"Insert at head O(1); at tail/search O(n)","O(n) nodes",steps));});
    CROW_ROUTE(app,"/api/dsa/linked-list/delete").methods(crow::HTTPMethod::Post)([explain,numsFrom](const crow::request& req){json b=bodyJson(req);LinkedList<int> l;for(int x:numsFrom(b))l.insertBack(x);int val=b.value("value",0);bool ok=l.removeFirst([val](int x){return x==val;});std::ostringstream o;l.display(o);return jsonRes(200,explain("Singly Linked List - Delete",b,json{{"deleted",ok},{"list",o.str()}},"Search O(n), delete O(1) once found","O(1) auxiliary","1) Traverse with prev pointer. 2) Bypass target node. 3) Free memory."));});
    CROW_ROUTE(app,"/api/dsa/linked-list/search").methods(crow::HTTPMethod::Post)([explain,numsFrom](const crow::request& req){json b=bodyJson(req);LinkedList<int> l;for(int x:numsFrom(b))l.insertBack(x);int val=b.value("value",0);auto* p=l.search([val](int x){return x==val;});return jsonRes(200,explain("Singly Linked List - Search",b,json{{"found",p!=nullptr},{"value",val}},"O(n)","O(1) auxiliary","1) Start at head. 2) Compare each node. 3) Return first match or null."));});
    CROW_ROUTE(app,"/api/dsa/linked-list/display").methods(crow::HTTPMethod::Post)([explain,numsFrom](const crow::request& req){json b=bodyJson(req);LinkedList<int> l;for(int x:numsFrom(b))l.insertBack(x);std::ostringstream o;l.display(o);return jsonRes(200,explain("Singly Linked List - Traverse/Display",b,json{{"list",o.str()}},"O(n)","O(1) auxiliary","Visit each node exactly once from head to tail."));});

    CROW_ROUTE(app,"/api/dsa/queue/enqueue").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Queue<std::string> q;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])q.enqueue(x.get<std::string>());if(b.contains("value"))q.enqueue(b.value("value",""));std::ostringstream o;q.display(o);return jsonRes(200,explain("Queue - Enqueue",b,json{{"queue",o.str()},{"size",q.size()}},"O(1)","O(n) nodes","1) Create node. 2) Link rear to new node. 3) Move rear pointer."));});
    CROW_ROUTE(app,"/api/dsa/queue/dequeue").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Queue<std::string> q;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])q.enqueue(x.get<std::string>());std::string out;bool ok=false;if(!q.isEmpty()){out=q.dequeue();ok=true;}std::ostringstream o;q.display(o);return jsonRes(200,explain("Queue - Dequeue (FIFO)",b,json{{"dequeued",ok?json(out):json(nullptr)},{"queue",o.str()}},"O(1)","O(1) auxiliary","Remove from front; move front pointer; update rear if empty."));});
    CROW_ROUTE(app,"/api/dsa/queue/peek").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Queue<std::string> q;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])q.enqueue(x.get<std::string>());json front=q.isEmpty()?json(nullptr):json(q.peek());return jsonRes(200,explain("Queue - Peek",b,json{{"front",front}},"O(1)","O(1)","Read front node without removing it."));});
    CROW_ROUTE(app,"/api/dsa/queue/display").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Queue<std::string> q;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])q.enqueue(x.get<std::string>());std::ostringstream o;q.display(o);return jsonRes(200,explain("Queue - Display",b,json{{"queue",o.str()}},"O(n)","O(1)","Traverse from front to rear."));});

    struct Exp { std::string id; long long minutes; };
    auto expCmp=[](const Exp&a,const Exp&b){return a.minutes<b.minutes;};
    auto buildExp=[expCmp](const json&b){PriorityQueue<Exp,decltype(expCmp)> pq(expCmp);if(b.contains("donations")&&b["donations"].is_array())for(auto&x:b["donations"])pq.insert({x.value("id","demo"),x.value("minutes_until_expiry",60)});return pq;};
    auto expDisplay=[](const PriorityQueue<Exp,decltype(expCmp)>& pq){std::ostringstream o;o<<"[";const auto&d=pq.data();for(size_t i=0;i<d.size();++i){o<<d[i].id<<"("<<d[i].minutes<<"m)";if(i+1<d.size())o<<", ";}o<<"]";return o.str();};
    CROW_ROUTE(app,"/api/dsa/priority-queue/insert").methods(crow::HTTPMethod::Post)([explain,expCmp,buildExp,expDisplay](const crow::request& req){json b=bodyJson(req);auto pq=buildExp(b);if(b.contains("id"))pq.insert({b.value("id","new"),b.value("minutes_until_expiry",60)});return jsonRes(200,explain("Priority Queue (Binary Min-Heap) - Insert",b,json{{"heap",expDisplay(pq)},{"peek",pq.empty()?"":pq.peek().id}},"Insert O(log n)","O(n)","1) Append at end. 2) Sift up while parent has larger expiry time."));});
    CROW_ROUTE(app,"/api/dsa/priority-queue/extract").methods(crow::HTTPMethod::Post)([explain,expCmp,buildExp,expDisplay](const crow::request& req){json b=bodyJson(req);auto pq=buildExp(b);json top=nullptr;if(!pq.empty()){auto e=pq.extractMin();top={{"id",e.id},{"minutes_until_expiry",e.minutes}};}return jsonRes(200,explain("Priority Queue - Extract Minimum (Most Urgent)",b,json{{"extracted",top},{"heap",expDisplay(pq)}},"Extract O(log n)","O(1) auxiliary","Remove root; replace with last element; sift down (heapify).")); });
    CROW_ROUTE(app,"/api/dsa/priority-queue/peek").methods(crow::HTTPMethod::Post)([explain,expCmp,buildExp,expDisplay](const crow::request& req){json b=bodyJson(req);auto pq=buildExp(b);return jsonRes(200,explain("Priority Queue - Peek",b,json{{"most_urgent",pq.empty()?json(nullptr):json({{"id",pq.peek().id},{"minutes_until_expiry",pq.peek().minutes}})}},"O(1)","O(1)","Root is always the earliest expiry (minimum key).")); });
    CROW_ROUTE(app,"/api/dsa/priority-queue/display").methods(crow::HTTPMethod::Post)([explain,expCmp,buildExp,expDisplay](const crow::request& req){json b=bodyJson(req);auto pq=buildExp(b);return jsonRes(200,explain("Priority Queue - Display Heap",b,json{{"heap",expDisplay(pq)},{"size",pq.size()}},"O(n)","O(1) auxiliary","Print underlying array; parent at (i-1)/2, children at 2i+1 and 2i+2.")); });

    CROW_ROUTE(app,"/api/dsa/hash-table/insert").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);HashTable<std::string,std::string> ht(8);if(b.contains("entries")&&b["entries"].is_array())for(auto&e:b["entries"])ht.insert(e.value("key",""),e.value("value",""));std::string k=b.value("key",""),v=b.value("value","");ht.insert(k,v);std::ostringstream o;ht.display(o);return jsonRes(200,explain("Hash Table (Separate Chaining) - Insert/Update",b,json{{"buckets",o.str()},{"size",ht.size()}},"Average O(1), worst O(n)","O(n+b)","1) Hash key to bucket. 2) Scan chain for duplicate. 3) Update or append entry."));});
    CROW_ROUTE(app,"/api/dsa/hash-table/search").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);HashTable<std::string,std::string> ht(8);if(b.contains("entries")&&b["entries"].is_array())for(auto&e:b["entries"])ht.insert(e.value("key",""),e.value("value",""));std::string k=b.value("key","");auto* v=ht.search(k);std::ostringstream o;ht.display(o);return jsonRes(200,explain("Hash Table - Search",b,json{{"found",v!=nullptr},{"value",v?json(*v):json(nullptr)},{"buckets",o.str()}},"Average O(1), worst O(n)","O(1) auxiliary","Hash key, scan its chain, return matching value."));});
    CROW_ROUTE(app,"/api/dsa/hash-table/delete").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);HashTable<std::string,std::string> ht(8);if(b.contains("entries")&&b["entries"].is_array())for(auto&e:b["entries"])ht.insert(e.value("key",""),e.value("value",""));std::string k=b.value("key","");bool ok=ht.remove(k);std::ostringstream o;ht.display(o);return jsonRes(200,explain("Hash Table - Delete",b,json{{"deleted",ok},{"buckets",o.str()}},"Average O(1), worst O(n)","O(1) auxiliary","Hash key, find in chain, unlink entry."));});
    CROW_ROUTE(app,"/api/dsa/hash-table/display").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);HashTable<std::string,std::string> ht(8);if(b.contains("entries")&&b["entries"].is_array())for(auto&e:b["entries"])ht.insert(e.value("key",""),e.value("value",""));std::ostringstream o;ht.display(o);return jsonRes(200,explain("Hash Table - Display Buckets",b,json{{"buckets",o.str()}},"O(n+b)","O(1) auxiliary","Print each bucket and its chained key:value entries."));});

    CROW_ROUTE(app,"/api/dsa/sorting/run").methods(crow::HTTPMethod::Post)([explain,numsFrom,joinInts](const crow::request& req){
        json b=bodyJson(req); auto v=numsFrom(b);
        std::string alg=b.value("algorithm","merge");
        if(alg=="quick") Sorting::quickSort(v); else if(alg=="insertion") Sorting::insertionSort(v); else Sorting::mergeSort(v);
        std::string tc = alg=="merge" ? "O(n log n)" : (alg=="quick" ? "O(n log n) average, O(n^2) worst" : "O(n^2)");
        std::string sc = alg=="merge" ? "O(n)" : (alg=="quick" ? "O(log n) average stack" : "O(1)");
        std::string steps = alg=="merge" ? "Divide array, sort halves, merge in order."
                          : (alg=="quick" ? "Pick pivot, partition smaller/larger, recurse."
                                          : "Grow sorted prefix by inserting each next value.");
        return jsonRes(200, explain("Sorting - "+alg, b, json{{"sorted",v},{"display",joinInts(v)}}, "Time: "+tc, "Space: "+sc, steps));
    });
    CROW_ROUTE(app,"/api/dsa/searching/run").methods(crow::HTTPMethod::Post)([explain,numsFrom](const crow::request& req){
        json b=bodyJson(req); auto v=numsFrom(b);
        int target=b.value("target",0); std::string alg=b.value("algorithm","linear"); int idx=-1;
        if(alg=="binary"){ Sorting::mergeSort(v); idx=Searching::binarySearch(v,target); } else idx=Searching::linearSearch(v,target);
        std::string tc = alg=="binary" ? "O(log n) after sort" : "O(n)";
        std::string steps = alg=="binary" ? "Requires sorted array; repeatedly halve search interval." : "Check each element from left to right.";
        return jsonRes(200, explain("Searching - "+alg, b, json{{"index",idx},{"found",idx>=0},{"array",v}}, "Time: "+tc, "Space: O(1)", steps));
    });

    auto graphFrom=[](const json&b){Graph g;if(b.contains("edges")&&b["edges"].is_array())for(auto&e:b["edges"])g.addEdge(e.value("from",""),e.value("to",""),e.value("weight",1.0),e.value("undirected",true));else{auto demo=MatchingService::buildSampleLocationGraph();return demo;}return g;};
    auto vecJson=[](const std::vector<std::string>&v){json a=json::array();for(auto&s:v)a.push_back(s);return a;};
    CROW_ROUTE(app,"/api/dsa/graph/bfs").methods(crow::HTTPMethod::Post)([explain,graphFrom,vecJson](const crow::request& req){json b=bodyJson(req);auto g=graphFrom(b);auto order=g.bfs(b.value("start",""));return jsonRes(200,explain("Graph - BFS",b,json{{"visited",vecJson(order)}},"Time O(V+E)","Space O(V)","Use a queue; visit neighbors level by level."));});
    CROW_ROUTE(app,"/api/dsa/graph/dfs").methods(crow::HTTPMethod::Post)([explain,graphFrom,vecJson](const crow::request& req){json b=bodyJson(req);auto g=graphFrom(b);auto order=g.dfs(b.value("start",""));return jsonRes(200,explain("Graph - DFS",b,json{{"visited",vecJson(order)}},"Time O(V+E)","Space O(V)","Use a stack; explore as deep as possible before backtracking."));});
    CROW_ROUTE(app,"/api/dsa/graph/dijkstra").methods(crow::HTTPMethod::Post)([explain,graphFrom,vecJson](const crow::request& req){json b=bodyJson(req);auto g=graphFrom(b);auto r=g.dijkstra(b.value("start",""),b.value("target",""));json dist=json::object();for(auto&[k,v]:r.distance)if(v<std::numeric_limits<double>::infinity())dist[k]=v;return jsonRes(200,explain("Graph - Dijkstra Shortest Path",b,json{{"reachable",r.reachable},{"total_distance",r.reachable?json(r.totalDistance):json(nullptr)},{"distances",dist},{"path",vecJson(r.path)}},"Time O((V+E) log V)","Space O(V)","Use min-priority queue; relax edges with non-negative weights."));});
    CROW_ROUTE(app,"/api/dsa/graph/display").methods(crow::HTTPMethod::Post)([explain,graphFrom](const crow::request& req){json b=bodyJson(req);auto g=graphFrom(b);std::ostringstream o;g.display(o);return jsonRes(200,explain("Graph - Adjacency List",b,json{{"graph",o.str()}},"O(V+E) build/display","O(V+E)","Store each vertex with a list of outgoing weighted edges."));});

    CROW_ROUTE(app,"/api/dsa/stack/push").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Stack<std::string> s;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])s.push(x.get<std::string>());if(b.contains("value"))s.push(b.value("value",""));std::ostringstream o;s.display(o);return jsonRes(200,explain("Stack - Push (Admin Action History)",b,json{{"stack",o.str()},{"size",s.size()}},"O(1)","O(n) nodes","Add node at top. Used for reversible admin operations demo."));});
    CROW_ROUTE(app,"/api/dsa/stack/pop").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Stack<std::string> s;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])s.push(x.get<std::string>());json popped=nullptr;if(!s.isEmpty())popped=s.pop();std::ostringstream o;s.display(o);return jsonRes(200,explain("Stack - Pop (Undo Last Action)",b,json{{"popped",popped},{"stack",o.str()}},"O(1)","O(1) auxiliary","Remove top node; LIFO order."));});
    CROW_ROUTE(app,"/api/dsa/stack/peek").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Stack<std::string> s;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])s.push(x.get<std::string>());return jsonRes(200,explain("Stack - Peek",b,json{{"top",s.isEmpty()?json(nullptr):json(s.peek())}},"O(1)","O(1)","Read most recent admin action without removing it."));});
    CROW_ROUTE(app,"/api/dsa/stack/display").methods(crow::HTTPMethod::Post)([explain](const crow::request& req){json b=bodyJson(req);Stack<std::string> s;if(b.contains("values")&&b["values"].is_array())for(auto&x:b["values"])s.push(x.get<std::string>());std::ostringstream o;s.display(o);return jsonRes(200,explain("Stack - Display",b,json{{"stack",o.str()}},"O(n)","O(1) auxiliary","Traverse from top to bottom."));});
}

void registerPublicRoutes(ZeroHungerApp& app, AppContext& ctx) {
    // Public stats: real counts only. No fake meals.
    CROW_ROUTE(app, "/api/public/stats").methods(crow::HTTPMethod::Get)([&ctx](const crow::request&){
        if (ctx.demoMode()) return jsonRes(200, DemoStore::instance().publicStats());
        auto r = ctx.supabase().rpc("public_stats", json::object(), "");
        if (r.ok()) {
            json data = SupabaseService::parseJsonSafe(r.body);
            if (data.is_object()) { data["demo"] = false; return jsonRes(200, data); }
        }
        // Fallback: compute with anon-key REST selects (counts may be limited by RLS, so zeros are safer than lies).
        json out = {{"total_donations",0},{"active_donations",0},{"completed_donations",0},{"verified_donors",0},{"verified_receivers",0},{"total_quantity_distributed",0},{"demo",false}};
        return jsonRes(200, out);
    });

    // Public donations: sanitized fields only.
    CROW_ROUTE(app, "/api/public/donations").methods(crow::HTTPMethod::Get)([&ctx](const crow::request&){
        if (ctx.demoMode()) return jsonRes(200, json{{"items", DemoStore::instance().publicDonations()}, {"demo", true}});
        auto r = ctx.supabase().rpc("public_available_donations", json::object(), "");
        if (r.ok()) {
            json data = SupabaseService::parseJsonSafe(r.body);
            if (data.is_array()) {
                json items = json::array();
                for (auto& d : data) items.push_back(sanitizePublicDonation(d));
                return jsonRes(200, json{{"items", items}, {"demo", false}});
            }
        }
        // Fallback: try anon select of safe columns only.
        auto s = ctx.supabase().select("donations", "select=id,food_name,category,city,quantity,remaining_quantity,quantity_unit,image_url,safe_collection_deadline,status&status=in.(available,partially_reserved)&remaining_quantity=gt.0&safe_collection_deadline=gt.now()&order=safe_collection_deadline.asc", "");
        json items = json::array();
        auto arr = SupabaseService::parseJsonSafe(s.body);
        if (s.ok() && arr.is_array()) for (auto& d : arr) items.push_back(sanitizePublicDonation(d));
        return jsonRes(200, json{{"items", items}, {"demo", false}});
    });

    // App insights: simple DSA usage on real/demo data (beginner-friendly).
    CROW_ROUTE(app, "/api/app-insights").methods(crow::HTTPMethod::Get)([&ctx](const crow::request&){
        // Collect donations and requests from demo or live (admin/service context not required; use safe public data + demo store).
        json donations = json::array();
        json requests = json::array();
        if (ctx.demoMode()) {
            donations = DemoStore::instance().listDonations("");
            requests = DemoStore::instance().adminList("donation_requests", "");
        } else {
            // Use public RPC/list for safe donation data.
            auto r = ctx.supabase().rpc("public_available_donations", json::object(), "");
            auto d = SupabaseService::parseJsonSafe(r.body);
            if (r.ok() && d.is_array()) donations = d;
            // Requests are private; for insights we only use request counts from donations context if unavailable.
        }

        // LinkedList: recent activity feed (last 6 donations/requests).
        LinkedList<std::string> feed;
        int feedCount = 0;
        for (auto it = donations.rbegin(); it != donations.rend() && feedCount < 4; ++it, ++feedCount) {
            feed.insertFront("Donation: " + it->value("food_name", "Food") + " (" + it->value("city", "") + ")");
        }
        for (auto it = requests.rbegin(); it != requests.rend() && feedCount < 6; ++it, ++feedCount) {
            feed.insertFront("Request: " + it->value("status", "pending") + " for donation " + it->value("donation_id", ""));
        }
        json feedArr = json::array();
        feed.traverse([&](const std::string& s){ feedArr.push_back(s); });

        // Queue: pending request review order (FIFO).
        Queue<std::string> pendingQ;
        for (auto& r : requests) {
            if (r.value("status", "") == "pending") pendingQ.enqueue(r.value("id", ""));
        }
        json pendingArr = json::array();
        // Drain queue to show FIFO order (demo-only snapshot; no mutation of source data).
        while (!pendingQ.isEmpty()) pendingArr.push_back(pendingQ.dequeue());

        // HashTable: category counts + duplicate pending-request detection key.
        HashTable<std::string, int> catCounts(16);
        std::vector<std::string> catKeys;
        for (auto& d : donations) {
            std::string cat = d.value("category", "Other");
            int* found = catCounts.search(cat);
            if (found) { *found = *found + 1; }
            else { catCounts.insert(cat, 1); catKeys.push_back(cat); }
        }
        json catObj = json::object();
        for (auto& k : catKeys) { int* v = catCounts.search(k); if (v) catObj[k] = *v; }

        HashTable<std::string, int> reqKeys(32);
        json duplicatePending = json::array();
        for (auto& r : requests) {
            if (r.value("status", "") != "pending") continue;
            std::string key = r.value("donation_id", "") + ":" + r.value("receiver_id", "");
            int* found = reqKeys.search(key);
            if (found) { *found = *found + 1; duplicatePending.push_back(key); }
            else reqKeys.insert(key, 1);
        }

        // Linear search: simple city filter example (first Islamabad donation).
        std::vector<std::string> cities;
        for (auto& d : donations) cities.push_back(d.value("city", ""));
        int cityIdx = Searching::linearSearch(cities, std::string("Islamabad"));
        json cityExample = json{{"algorithm","LinearSearch"},{"target","Islamabad"},{"found_index",cityIdx},{"time_complexity","O(n)"}};

        // Sorting: small expiry watchlist using InsertionSort (easy to explain).
        std::vector<std::pair<long long, std::string>> watch;
        for (auto& d : donations) {
            long long exp = MatchingService::parseIsoToEpoch(d.value("safe_collection_deadline", ""));
            watch.push_back({exp == 0 ? (long long)9e18 : exp, d.value("food_name", "Food")});
        }
        // simple insertion sort by expiry (ascending)
        for (size_t i = 1; i < watch.size(); ++i) {
            auto key = watch[i];
            size_t j = i;
            while (j > 0 && watch[j-1].first > key.first) { watch[j] = watch[j-1]; --j; }
            watch[j] = key;
        }
        json watchArr = json::array();
        for (size_t i = 0; i < watch.size() && i < 5; ++i) watchArr.push_back(json{{"food_name", watch[i].second}, {"expiry_epoch", watch[i].first}});

        return jsonRes(200, json{
            {"demo", ctx.demoMode()},
            {"structures_used", json::array({
                json{{"name","LinkedList"},{"use","Recent activity feed (last items)"},{"time_complexity","Insert O(1) at head, traverse O(n)"}},
                json{{"name","Queue"},{"use","Pending request review order (FIFO)"},{"time_complexity","Enqueue/Dequeue O(1)"}},
                json{{"name","HashTable"},{"use","Category counts and duplicate pending-request detection"},{"time_complexity","Average O(1) insert/search"}},
                json{{"name","LinearSearch"},{"use","Find first donation in a target city"},{"time_complexity","O(n)"}},
                json{{"name","InsertionSort"},{"use","Sort small expiry watchlist by soonest deadline"},{"time_complexity","O(n^2), good for small lists"}}
            })},
            {"recent_activity", feedArr},
            {"pending_request_queue", pendingArr},
            {"category_counts", catObj},
            {"duplicate_pending_request_keys", duplicatePending},
            {"city_search_example", cityExample},
            {"expiry_watchlist", watchArr}
        });
    });
}

} // namespace zh

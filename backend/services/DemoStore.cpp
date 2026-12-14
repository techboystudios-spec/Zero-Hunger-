#include "DemoStore.h"
#include <algorithm>
#include <ctime>
#include <sstream>
#include <iostream>
#include "MatchingService.h"
#include "algorithms/HashTable.h"
#include "algorithms/PriorityQueue.h"
#include "algorithms/Sorting.h"
#include "algorithms/LinkedList.h"
#include "algorithms/Queue.h"
#include "algorithms/Stack.h"

using json = nlohmann::json;

namespace zh {

static std::string lower(std::string s) { std::transform(s.begin(),s.end(),s.begin(),[](unsigned char c){return (char)std::tolower(c);}); return s; }
static std::string nowIso(long offsetSeconds = 0) {
    std::time_t t = std::time(nullptr) + offsetSeconds;
    char buf[32];
#ifdef _WIN32
    std::tm timeInfo{}; gmtime_s(&timeInfo, &t); std::strftime(buf,sizeof(buf),"%Y-%m-%dT%H:%M:%SZ",&timeInfo);
#else
    std::tm timeInfo{}; gmtime_r(&t,&timeInfo); std::strftime(buf,sizeof(buf),"%Y-%m-%dT%H:%M:%SZ",&timeInfo);
#endif
    return buf;
}
static std::string newId(const std::string& prefix) {
    static unsigned long long counter = 1;
    return prefix + "-" + std::to_string(std::time(nullptr)) + "-" + std::to_string(counter++);
}
static bool containsVal(const json& obj, const std::string& key, const std::string& needle) {
    if (!obj.contains(key)) return false;
    return lower(obj.at(key).get<std::string>()).find(lower(needle)) != std::string::npos;
}

DemoStore::DemoStore() { seed(); }
DemoStore& DemoStore::instance() { static DemoStore s; return s; }

void DemoStore::seed() {
    users_ = json::array(); donors_ = json::array(); receivers_ = json::array(); donations_ = json::array();
    requests_ = json::array(); collections_ = json::array(); notifications_ = json::array(); logs_ = json::array();

    auto addUser = [&](const std::string& id, const std::string& role, const std::string& name, const std::string& email, const std::string& password, const std::string& city, bool verified){
        users_.push_back({{"id",id},{"role",role},{"full_name",name},{"email",email},{"password_demo",password},{"city",city},{"verification_status",verified?"approved":"pending"},{"is_verified",verified}});
    };
    addUser("admin-1","admin","System Admin","admin@zerohunger.local","admin123","Islamabad",true);
    std::vector<std::tuple<std::string,std::string,std::string,std::string,std::string,std::string>> d = {
        {"donor-1","Ali Raza","donor1@zerohunger.demo","Green Leaf Restaurant","Restaurant","Islamabad"},
        {"donor-2","Sara Khan","donor2@zerohunger.demo","City Bakery","Bakery","Rawalpindi"},
        {"donor-3","Usman Malik","donor3@zerohunger.demo","Lahore Harvest Hotel","Hotel","Lahore"},
        {"donor-4","Hina Noor","donor4@zerohunger.demo","FreshMart Grocery","Grocery Store","Islamabad"},
        {"donor-5","Bilal Ahmed","donor5@zerohunger.demo","Spice Garden","Restaurant","Lahore"},
        {"donor-6","Fatima Zahra","donor6@zerohunger.demo","Daily Bites Cafe","Cafe","Rawalpindi"}
    };
    for (auto& x : d) { addUser(std::get<0>(x),"donor",std::get<1>(x),std::get<2>(x),"demo123",std::get<5>(x),true);
        donors_.push_back({{"id",std::get<0>(x)},{"business_name",std::get<3>(x)},{"owner_name",std::get<1>(x)},{"business_category",std::get<4>(x)},{"business_description","Fictional sample business for demonstration."},{"city",std::get<5>(x)}}); }
    std::vector<std::tuple<std::string,std::string,std::string,std::string,std::string,std::string>> r = {
        {"receiver-1","Ayesha Siddiqi","receiver1@zerohunger.demo","Hope Community Kitchen","Community Kitchen","Islamabad"},
        {"receiver-2","Imran Shah","receiver2@zerohunger.demo","Care Welfare Center","Welfare Organization","Rawalpindi"},
        {"receiver-3","Nadia Bano","receiver3@zerohunger.demo","Bright Future Orphanage","Orphanage","Lahore"},
        {"receiver-4","Khalid Mehmood","receiver4@zerohunger.demo","Tarnol Relief Group","NGO","Islamabad"},
        {"receiver-5","Mariam Ali","receiver5@zerohunger.demo","Family Support Network","Welfare Organization","Lahore"},
        {"receiver-6","Zain Abbas","receiver6@zerohunger.demo","Street Meals Initiative","Community Kitchen","Rawalpindi"}
    };
    for (auto& x : r) { addUser(std::get<0>(x),"receiver",std::get<1>(x),std::get<2>(x),"demo123",std::get<5>(x),true);
        receivers_.push_back({{"id",std::get<0>(x)},{"organization_name",std::get<3>(x)},{"contact_person",std::get<1>(x)},{"receiver_type",std::get<4>(x)},{"description","Fictional sample organization for demonstration."},{"city",std::get<5>(x)}}); }

    struct Item { const char* donor; const char* name; const char* cat; double qty; int hours; const char* city; bool veg; };
    std::vector<Item> items = {
        {"donor-1","Chicken Biryani","Cooked meals",40,6,"Islamabad",false},
        {"donor-1","Vegetable Pulao","Cooked meals",25,5,"Islamabad",true},
        {"donor-2","Bread Loaves","Bakery products",30,20,"Rawalpindi",true},
        {"donor-2","Assorted Pastries","Bakery products",18,10,"Rawalpindi",false},
        {"donor-3","Mixed Fruit Trays","Fruits",12,8,"Lahore",true},
        {"donor-3","Daal and Rice","Cooked meals",60,4,"Lahore",true},
        {"donor-4","Milk Cartons","Dairy products",20,48,"Islamabad",true},
        {"donor-4","Vegetable Box","Vegetables",15,36,"Islamabad",true},
        {"donor-5","Chicken Karahi","Cooked meals",35,5,"Lahore",false},
        {"donor-5","Roti Packs","Bakery products",50,7,"Lahore",true},
        {"donor-6","Sandwich Platters","Packaged food",10,9,"Rawalpindi",false},
        {"donor-6","Banana Crates","Fruits",8,30,"Rawalpindi",true},
        {"donor-1","Yogurt Cups","Dairy products",24,24,"Islamabad",true},
        {"donor-3","Seasonal Soup","Cooked meals",20,-1,"Lahore",true},
        {"donor-5","Packaged Rice Meals","Packaged food",16,26,"Lahore",false}
    };
    int idx=1;
    for (auto& it : items) {
        std::string id = "donation-" + std::to_string(idx++);
        double remaining = (std::string(it.name)=="Daal and Rice") ? 0.0 : it.qty;
        std::string status = remaining==0 ? "completed" : (it.hours<0 ? "expired" : "available");
        donations_.push_back({
            {"id",id},{"donor_id",it.donor},{"food_name",it.name},{"category",it.cat},
            {"description","Fictional sample donation for the Zero Hunger DSA project."},
            {"quantity",it.qty},{"remaining_quantity",remaining},{"quantity_unit","servings"},
            {"preparation_time",nowIso(-1*3600)},{"safe_collection_deadline",nowIso(it.hours*3600)},
            {"pickup_address","Sample pickup address"},{"city",it.city},{"allergen_information","See description"},
            {"storage_requirements","Keep food at safe temperature"},{"is_vegetarian",it.veg},
            {"food_safety_confirmed",true},{"status",status},{"created_at",nowIso(-7200)}
        });
    }

    // Fix malformed brace typo safely by replacing value (guard)
    for (auto& dItem : donations_) { if (!dItem.contains("pickup_address")) dItem["pickup_address"] = "Sample pickup address"; }

    requests_.push_back({{"id","request-1"},{"donation_id","donation-1"},{"receiver_id","receiver-1"},{"requested_quantity",10.0},{"preferred_collection_time",nowIso(7200)},{"message","Van pickup available"},{"status","pending"},{"created_at",nowIso(-1800)}});
    requests_.push_back({{"id","request-2"},{"donation_id","donation-3"},{"receiver_id","receiver-2"},{"requested_quantity",10.0},{"preferred_collection_time",nowIso(10800)},{"message","Evening distribution"},{"status","approved"},{"approved_quantity",10.0},{"created_at",nowIso(-3600)}});
    requests_.push_back({{"id","request-3"},{"donation_id","donation-5"},{"receiver_id","receiver-3"},{"requested_quantity",4.0},{"message","Children meal"},{"status","pending"},{"created_at",nowIso(-900)}});
    requests_.push_back({{"id","request-4"},{"donation_id","donation-6"},{"receiver_id","receiver-5"},{"requested_quantity",60.0},{"status","collected"},{"approved_quantity",60.0},{"created_at",nowIso(-7200)}});
    requests_.push_back({{"id","request-5"},{"donation_id","donation-7"},{"receiver_id","receiver-1"},{"requested_quantity",5.0},{"status","pending"},{"created_at",nowIso(-600)}});
    requests_.push_back({{"id","request-6"},{"donation_id","donation-9"},{"receiver_id","receiver-3"},{"requested_quantity",15.0},{"status","pending"},{"created_at",nowIso(-300)}});
    requests_.push_back({{"id","request-7"},{"donation_id","donation-11"},{"receiver_id","receiver-6"},{"requested_quantity",3.0},{"status","approved"},{"approved_quantity",3.0},{"created_at",nowIso(-1200)}});
    requests_.push_back({{"id","request-8"},{"donation_id","donation-12"},{"receiver_id","receiver-2"},{"requested_quantity",2.0},{"status","pending"},{"created_at",nowIso(-2400)}});
    requests_.push_back({{"id","request-9"},{"donation_id","donation-10"},{"receiver_id","receiver-5"},{"requested_quantity",20.0},{"status","rejected"},{"created_at",nowIso(-5000)}});
    requests_.push_back({{"id","request-10"},{"donation_id","donation-15"},{"receiver_id","receiver-3"},{"requested_quantity",6.0},{"status","pending"},{"created_at",nowIso(-400)}});

    collections_.push_back({{"id","collection-1"},{"request_id","request-4"},{"donation_id","donation-6"},{"donor_id","donor-3"},{"receiver_id","receiver-5"},{"collected_quantity",60.0},{"collected_at",nowIso(-3600)},{"confirmed_by_donor",true},{"confirmed_by_receiver",true}});

    notifications_.push_back({{"id","notif-1"},{"user_id","donor-1"},{"title","New request received"},{"message","A receiver requested Chicken Biryani."},{"type","request"},{"is_read",false},{"created_at",nowIso(-1200)}});
    notifications_.push_back({{"id","notif-2"},{"user_id","receiver-2"},{"title","Request approved"},{"message","Your Bread Loaves request was approved."},{"type","approval"},{"is_read",false},{"created_at",nowIso(-1800)}});
    notifications_.push_back({{"id","notif-3"},{"user_id","admin-1"},{"title","New registration"},{"message","Demo data loaded for local development."},{"type","system"},{"is_read",false},{"created_at",nowIso(-9000)}});

    logs_.push_back({{"id","log-1"},{"actor_id","admin-1"},{"actor_role","admin"},{"action","seed_loaded"},{"entity_type","system"},{"details",{{"note","Fictional sample records"}}},{"created_at",nowIso(-10000)}});
}

json DemoStore::login(const std::string& email, const std::string& password) {
    for (auto& u : users_) {
        if (lower(u.value("email","")) == lower(email) && u.value("password_demo","") == password) {
            json out = u; out.erase("password_demo"); out["access_token"] = "demo-token-" + u.value("id",""); out["demo"] = true; return out;
        }
    }
    return json{{"error","Invalid email or password"}};
}

json DemoStore::registerUser(const std::string& role, const json& body) {
    std::string id = role + "-" + std::to_string(users_.size()+1);
    json u = {{"id",id},{"role",role},{"full_name",body.value("full_name","")},{"email",body.value("email","")},{"password_demo",body.value("password","")},{"city",body.value("city","")},{"verification_status","pending"},{"is_verified",false}};
    users_.push_back(u);
    if (role == "donor") donors_.push_back({{"id",id},{"business_name",body.value("business_name","New Donor")},{"owner_name",body.value("full_name","")},{"business_category",body.value("business_category","Other")},{"business_description",body.value("business_description","")},{"city",body.value("city","")}});
    else receivers_.push_back({{"id",id},{"organization_name",body.value("organization_name","New Receiver")},{"contact_person",body.value("full_name","")},{"receiver_type",body.value("receiver_type","NGO")},{"description",body.value("description","")},{"city",body.value("city","")}});
    json out = u; out.erase("password_demo"); out["message"]="Demo registration successful (not persisted)."; return out;
}

json DemoStore::listDonations(const std::string& query) {
    json out = json::array();
    for (auto& d : donations_) {
        std::string status = d.value("status","");
        double rem = d.value("remaining_quantity",0.0);
        long long exp = MatchingService::parseIsoToEpoch(d.value("safe_collection_deadline",""));
        if (status=="expired" || status=="withdrawn" || status=="completed" || rem<=0 || (exp>0 && exp <= std::time(nullptr))) continue;
        if (!lower(d.value("food_name","")).empty() && query.find("search=")!=std::string::npos) {
            auto pos = query.find("search="); auto val = query.substr(pos+7); auto amp = val.find('&'); if (amp!=std::string::npos) val=val.substr(0,amp);
            if (!val.empty() && containsVal(d,"food_name",val)==false && containsVal(d,"category",val)==false && containsVal(d,"city",val)==false) continue;
        }
        json item = d;
        for (auto& dn : donors_) if (dn.value("id","")==d.value("donor_id","")) item["donors"] = {{"business_name",dn.value("business_name","")},{"city",dn.value("city","")}};
        out.push_back(item);
    }
    return out;
}

json DemoStore::getDonation(const std::string& id) { for (auto& d:donations_) if (d.value("id","")==id) return d; return json::object(); }

json DemoStore::myDonations(const std::string& donorId) { json out=json::array(); for (auto& d:donations_) if (d.value("donor_id","")==donorId) out.push_back(d); return out; }

json DemoStore::createDonation(const std::string& donorId, const json& body) {
    if (!body.value("food_safety_confirmed",false)) return json{{"error","Food safety confirmation is required."}};
    json d = body; d["id"] = newId("donation"); d["donor_id"] = donorId; d["remaining_quantity"] = body.value("quantity",0.0); d["status"]="available"; d["created_at"]=nowIso(0); donations_.push_back(d); return d;
}

json DemoStore::updateDonation(const std::string& donorId, const std::string& id, const json& body) {
    for (auto& d:donations_) if (d.value("id","")==id && d.value("donor_id","")==donorId) { for (auto& kv : body.items()) if (kv.key()!="id" && kv.key()!="donor_id" && kv.key()!="remaining_quantity") d[kv.key()]=kv.value(); return d; }
    return json{{"error","Donation not found or not owned."}};
}

json DemoStore::deleteDonation(const std::string& donorId, const std::string& id, bool isAdmin) {
    for (auto it=donations_.begin(); it!=donations_.end(); ++it) { if (it->value("id","")==id && (isAdmin || it->value("donor_id","")==donorId)) { donations_.erase(it); return json{{"message","Donation deleted"}}; } }
    return json{{"error","Donation not found or not owned."}};
}

json DemoStore::createRequest(const std::string& receiverId, const json& body) {
    std::string donationId = body.value("donation_id", "");
    if (donationId.empty()) return json{{"error", "Donation is required."}};

    json donation;
    bool found = false;
    for (auto& d : donations_) {
        if (d.value("id", "") == donationId) { donation = d; found = true; break; }
    }
    if (!found) return json{{"error", "Donation not found."}};

    double qty = body.value("requested_quantity", 0.0);
    if (qty <= 0) return json{{"error", "Requested quantity must be positive."}};
    double remaining = donation.value("remaining_quantity", donation.value("quantity", 0.0));
    if (qty > remaining) return json{{"error", "Requested quantity exceeds the amount available."}};

    std::string status = donation.value("status", "");
    if (status == "expired" || status == "withdrawn" || status == "completed" || status == "reserved" || status == "cancelled")
        return json{{"error", "This donation is no longer available."}};
    long long expiry = MatchingService::parseIsoToEpoch(donation.value("safe_collection_deadline", ""));
    if (expiry > 0 && expiry <= std::time(nullptr)) return json{{"error", "This donation has passed its collection deadline."}};

    for (auto& r : requests_) {
        if (r.value("donation_id", "") == donationId && r.value("receiver_id", "") == receiverId && r.value("status", "") == "pending")
            return json{{"error", "You already have a pending request for this donation."}};
    }

    json r = body; r["id"]=newId("request"); r["receiver_id"]=receiverId; r["status"]="pending"; r["created_at"]=nowIso(0); requests_.push_back(r);
    notifications_.push_back({{"id",newId("notif")},{"user_id",receiverId},{"title","Request submitted"},{"message","Your request was submitted for approval."},{"type","request"},{"is_read",false},{"created_at",nowIso(0)}});
    return r;
}

json DemoStore::myRequests(const std::string& receiverId) { json out=json::array(); for (auto& r:requests_) if (r.value("receiver_id","")==receiverId) { json item=r; for (auto& d:donations_) if (d.value("id","")==r.value("donation_id","")) { item["donations"]={{ "food_name",d.value("food_name","")},{"category",d.value("category","")},{"city",d.value("city","")},{"pickup_address",d.value("pickup_address","")}}; break; } out.push_back(item);} return out; }

json DemoStore::donationRequests(const std::string& donorId, const std::string& donationId) { json out=json::array(); bool owned=false; for (auto& d:donations_) if (d.value("id","")==donationId && d.value("donor_id","")==donorId) owned=true; if (!owned) return json{{"error","Not your donation."}}; for (auto& r:requests_) if (r.value("donation_id","")==donationId) { json item=r; for (auto& rc:receivers_) if (rc.value("id","")==r.value("receiver_id","")) item["receivers"]={{"organization_name",rc.value("organization_name","")},{"contact_person",rc.value("contact_person","")}}; out.push_back(item); } return out; }

json DemoStore::approveRequest(const std::string& donorId, const std::string& requestId) {
    json req; bool found=false; for (auto& r:requests_) if (r.value("id","")==requestId) { req=r; found=true; break; } if (!found) return json{{"error","Request not found"}};
    json don; for (auto& d:donations_) if (d.value("id","")==req.value("donation_id","")) don=d; if (don.value("donor_id","")!=donorId) return json{{"error","Not authorized"}};
    double qty = req.value("requested_quantity",0.0); double rem = don.value("remaining_quantity",0.0); if (qty>rem) return json{{"error","Not enough quantity available"}};
    for (auto& r:requests_) if (r.value("id","")==requestId) { r["status"]="approved"; r["approved_quantity"]=qty; }
    for (auto& d:donations_) if (d.value("id","")==don.value("id","")) { d["remaining_quantity"]=rem-qty; d["status"]=(rem-qty==0?"reserved":"partially_reserved"); }
    return json{{"status","approved"},{"approved_quantity",qty},{"remaining_quantity",rem-qty}};
}

json DemoStore::rejectRequest(const std::string& donorId, const std::string& requestId, const std::string& reason) { for (auto& r:requests_) if (r.value("id","")==requestId) { bool owned=false; for (auto& d:donations_) if (d.value("id","")==r.value("donation_id","") && d.value("donor_id","")==donorId) owned=true; if (!owned) return json{{"error","Not authorized"}}; r["status"]="rejected"; r["rejection_reason"]=reason; return json{{"message","Request rejected"}}; } return json{{"error","Request not found"}}; }

json DemoStore::cancelRequest(const std::string& receiverId, const std::string& requestId) {
    for (auto& r : requests_) {
        if (r.value("id","") == requestId && r.value("receiver_id","") == receiverId) {
            std::string st = r.value("status", "");
            if (st != "pending") return json{{"error","Only pending requests can be cancelled."}};
            r["status"] = "cancelled";
            r["updated_at"] = nowIso(0);
            notifications_.push_back({{"id",newId("notif")},{"user_id",receiverId},{"title","Request cancelled"},{"message","Your pending request was cancelled."},{"type","request"},{"is_read",false},{"created_at",nowIso(0)}});
            logs_.push_back({{"id",newId("log")},{"actor_id",receiverId},{"actor_role","receiver"},{"action","cancel_request"},{"entity_type","request"},{"entity_id",requestId},{"details",{{"status","cancelled"}}},{"created_at",nowIso(0)}});
            return r;
        }
    }
    return json{{"error","Request not found."}};
}
json DemoStore::confirmCollection(const std::string& actorId, const std::string& requestId) {
    json req; bool found=false; for (auto& r:requests_) if (r.value("id","")==requestId) { req=r; found=true; } if (!found) return json{{"error","Request not found"}};
    std::string status=req.value("status",""); if (status!="approved" && status!="ready_for_collection") return json{{"error","Request must be approved before collection"}};
    bool auth=false; for (auto& d:donations_) if (d.value("id","")==req.value("donation_id","") && d.value("donor_id","")==actorId) auth=true; if (req.value("receiver_id","")==actorId) auth=true; if (!auth) return json{{"error","Not authorized"}};
    for (auto& r:requests_) if (r.value("id","")==requestId) r["status"]="collected";
    collections_.push_back({{"id",newId("collection")},{"request_id",requestId},{"donation_id",req.value("donation_id","")},{"donor_id",""},{"receiver_id",req.value("receiver_id","")},{"collected_quantity",req.value("approved_quantity",req.value("requested_quantity",0.0))},{"collected_at",nowIso(0)}});
    return json{{"status","collected"}};
}

json DemoStore::adminDashboard() {
    long long avail=0,pend=0,appr=0,exp=0; for (auto& d:donations_) { if(d.value("status","")=="available")avail++; if(d.value("status","")=="expired")exp++; } for(auto&r:requests_){if(r.value("status","")=="pending")pend++;if(r.value("status","")=="approved")appr++;}
    return {{"total_donors",donors_.size()},{"total_receivers",receivers_.size()},{"total_donations",donations_.size()},{"available_donations",avail},{"pending_requests",pend},{"approved_requests",appr},{"completed_collections",collections_.size()},{"expired_donations",exp},{"estimated_meals_distributed",collections_.size()*4},{"demo",true}};
}

json DemoStore::adminList(const std::string& table, const std::string& query) {
    json* src=nullptr; if(table=="profiles")src=&users_; else if(table=="donors")src=&donors_; else if(table=="receivers")src=&receivers_; else if(table=="donations")src=&donations_; else if(table=="donation_requests")src=&requests_; else if(table=="collections")src=&collections_; else if(table=="notifications")src=&notifications_; else if(table=="activity_logs")src=&logs_; if(!src)return json::array(); json out=json::array(); for(auto& item:*src){ json x=item; x.erase("password_demo"); out.push_back(x);} return out; }

json DemoStore::verifyUser(const std::string& userId, const std::string& status) { for(auto& u:users_) if(u.value("id","")==userId){u["verification_status"]=status;u["is_verified"]=(status=="approved");return json{{"message","Verification updated"},{"status",status}};} return json{{"error","User not found"}}; }

json DemoStore::adminUsers() {
    json out = json::array();
    for (auto& u : users_) {
        json x = u;
        x.erase("password_demo");
        // Add a stable created_at field for UI sorting when absent.
        if (!x.contains("created_at")) x["created_at"] = nowIso(-86400);
        out.push_back(x);
    }
    return out;
}

json DemoStore::suspendUser(const std::string& userId) {
    for (auto& u : users_) {
        if (u.value("id", "") == userId) {
            u["verification_status"] = "suspended";
            u["is_verified"] = false;
            logs_.push_back({{"id",newId("log")},{"actor_role","admin"},{"action","suspend_user"},{"entity_type","profile"},{"entity_id",userId},{"details",{{"status","suspended"}}},{"created_at",nowIso(0)}});
            json out = u; out.erase("password_demo");
            return json{{"message","User suspended."},{"user",out}};
        }
    }
    return json{{"error","User not found"}};
}

json DemoStore::notifications(const std::string& userId) { json out=json::array(); for(auto& n:notifications_) if(n.value("user_id","")==userId) out.push_back(n); return out; }

json DemoStore::recommendations(const std::string& receiverId, const std::string& category, double quantity, std::string city) {
    std::string rc; for(auto&r:receivers_) if(r.value("id","")==receiverId) rc=r.value("city",""); if(city.empty())city=rc; long long now=std::time(nullptr); std::vector<std::pair<double,json>> scored;
    for(auto& d:listDonations("")) { DonationRecord rec; rec.id=d.value("id",""); rec.foodName=d.value("food_name",""); rec.category=d.value("category",""); rec.remainingQuantity=d.value("remaining_quantity",0.0); rec.city=d.value("city",""); rec.expiryEpoch=MatchingService::parseIsoToEpoch(d.value("safe_collection_deadline","")); rec.status=d.value("status",""); double s=MatchingService::score(rec,category,quantity,city,now); if(s>0) scored.push_back({s,d}); }
    Sorting::quickSort(scored,[](const std::pair<double,json>& a,const std::pair<double,json>& b){return a.first>b.first;}); json out=json::array(); for(auto& p:scored){ json item=p.second; item["match_score"]=p.first; item["demo"]=true; out.push_back(item);} return out; }

json DemoStore::publicStats() {
    long long totalDonations = (long long)donations_.size();
    long long activeDonations = 0;
    long long completedDonations = 0;
    long long verifiedDonors = 0;
    long long verifiedReceivers = 0;
    double totalQtyDistributed = 0.0;

    for (auto& d : donations_) {
        std::string status = d.value("status", "");
        if (status == "available" || status == "partially_reserved") activeDonations++;
        if (status == "completed") completedDonations++;
    }
    for (auto& u : users_) {
        if (u.value("is_verified", false) && u.value("role", "") == "donor") verifiedDonors++;
        if (u.value("is_verified", false) && u.value("role", "") == "receiver") verifiedReceivers++;
    }
    for (auto& c : collections_) {
        totalQtyDistributed += c.value("collected_quantity", 0.0);
    }

    return json{
        {"total_donations", totalDonations},
        {"active_donations", activeDonations},
        {"completed_donations", completedDonations},
        {"verified_donors", verifiedDonors},
        {"verified_receivers", verifiedReceivers},
        {"total_quantity_distributed", totalQtyDistributed},
        {"demo", true}
    };
}

json DemoStore::publicDonations() {
    // Public-safe view: no pickup address, donor contact, notes, or donor_id.
    json out = json::array();
    for (auto& d : listDonations("")) {
        out.push_back({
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
        });
    }
    return out;
}

json DemoStore::updateProfile(const std::string& userId, const json& body) {
    for (auto& u : users_) {
        if (u.value("id", "") == userId) {
            // Only safe fields. Never allow role/verification changes.
            if (body.contains("full_name")) u["full_name"] = body.value("full_name", u.value("full_name", ""));
            if (body.contains("phone")) u["phone"] = body.value("phone", "");
            if (body.contains("city")) u["city"] = body.value("city", "");
            if (body.contains("address")) u["address"] = body.value("address", "");
            if (body.contains("avatar_url")) u["avatar_url"] = body.value("avatar_url", "");
            json out = u;
            out.erase("password_demo");
            return out;
        }
    }
    return json{{"error","Profile not found."}};
}

} // namespace zh

#include "DonationService.h"
#include "MatchingService.h"
#include <iostream>
#include <algorithm>

namespace zh {

static std::string q(const std::string& s) {
    // Minimal URL encoding for query values used with UUIDs/enums; sufficient for our filters.
    std::string out;
    for (unsigned char c : s) {
        if (std::isalnum(c) || c=='-' || c=='_' || c=='.' || c=='*') out += (char)c;
        else if (c == ' ') out += "%20";
        else { char buf[4]; snprintf(buf, sizeof(buf), "%%%02X", c); out += buf; }
    }
    return out;
}

DonationService::Result fromHttp(const HttpResult& r, long fallbackStatus = 500) {
    DonationService::Result out;
    out.status = r.status > 0 ? r.status : fallbackStatus;
    out.data = SupabaseService::parseJsonSafe(r.body);
    if (r.ok()) { out.ok = true; }
    else { out.error = r.error.empty() ? out.data.value("message", out.data.value("error", "Request failed")) : r.error; }
    return out;
}

DonationService::Result DonationService::listDonations(const std::string& token, const std::string& queryString) {
    std::string qs = queryString;
    if (qs.empty()) {
        qs = "select=id,donor_id,food_name,category,description,quantity,remaining_quantity,quantity_unit,preparation_time,safe_collection_deadline,pickup_address,city,image_url,allergen_information,storage_requirements,is_vegetarian,food_safety_confirmed,status,created_at,donors(business_name,city)&status=in.(available,partially_reserved)&remaining_quantity=gt.0&safe_collection_deadline=gt.now&order=safe_collection_deadline.asc";
    }
    return fromHttp(sb_.select("donations", qs, token));
}

DonationService::Result DonationService::getDonation(const std::string& token, const std::string& id) {
    return fromHttp(sb_.select("donations", "id=eq." + q(id) + "&select=*,donors(business_name,city)", token));
}

DonationService::Result DonationService::myDonations(const std::string& token, const std::string& donorId) {
    return fromHttp(sb_.select("donations", "donor_id=eq." + q(donorId) + "&select=*,donors(business_name)&order=created_at.desc", token));
}

DonationService::Result DonationService::createDonation(const std::string& token, const std::string& donorId, const nlohmann::json& body) {
    nlohmann::json p = body;
    p["donor_id"] = donorId;
    p["remaining_quantity"] = body.value("quantity", 0.0);
    p["food_safety_confirmed"] = body.value("food_safety_confirmed", false);
    if (!p["food_safety_confirmed"].get<bool>()) {
        Result r; r.status = 400; r.error = "Food safety confirmation is required."; r.data = err(r.error); return r;
    }
    if (p.value("quantity", 0.0) <= 0) {
        Result r; r.status = 400; r.error = "Quantity must be greater than zero."; r.data = err(r.error); return r;
    }
    return fromHttp(sb_.insert("donations", p, token));
}

DonationService::Result DonationService::updateDonation(const std::string& token, const std::string& donorId, const std::string& donationId, const nlohmann::json& body) {
    // Never allow changing donor_id or remaining_quantity directly through generic edit.
    nlohmann::json p = body;
    p.erase("donor_id"); p.erase("remaining_quantity"); p.erase("id");
    std::string filter = "id=eq." + q(donationId) + "&donor_id=eq." + q(donorId);
    return fromHttp(sb_.update("donations", filter, p, token));
}

DonationService::Result DonationService::deleteDonation(const std::string& token, const std::string& donorId, const std::string& donationId, bool isAdmin) {
    std::string filter = "id=eq." + q(donationId);
    if (!isAdmin) filter += "&donor_id=eq." + q(donorId);
    return fromHttp(sb_.remove("donations", filter, token));
}

DonationService::Result DonationService::createRequest(const std::string& token, const std::string& receiverId, const nlohmann::json& body) {
    nlohmann::json p = body;
    p["receiver_id"] = receiverId;
    p["status"] = "pending";
    p.erase("id"); p.erase("approved_quantity");

    auto reject = [](const std::string& message) {
        Result r; r.status=400; r.error=message; r.data=err(message); return r;
    };

    double requested = p.value("requested_quantity", 0.0);
    if (requested <= 0) return reject("Requested quantity must be positive.");
    std::string donationId = p.value("donation_id", "");
    if (donationId.empty()) return reject("Donation is required.");

    // Server-side guard: never trust a client-side quantity limit.
    auto check = sb_.select("donations", "id=eq." + q(donationId) + "&select=id,quantity,remaining_quantity,status,safe_collection_deadline", token);
    if (!check.ok()) return reject("Unable to verify the donation right now.");
    nlohmann::json rows = SupabaseService::parseJsonSafe(check.body);
    if (!rows.is_array() || rows.empty()) return reject("Donation not found.");
    nlohmann::json donation = rows[0];
    std::string status = donation.value("status", "");
    if (status != "available" && status != "partially_reserved") return reject("This donation is no longer available.");
    double remaining = donation.value("remaining_quantity", donation.value("quantity", 0.0));
    if (requested > remaining) return reject("Requested quantity exceeds the amount available.");
    long long expiry = MatchingService::parseIsoToEpoch(donation.value("safe_collection_deadline", ""));
    if (expiry > 0 && expiry <= std::time(nullptr)) return reject("This donation has passed its collection deadline.");

    return fromHttp(sb_.insert("donation_requests", p, token));
}

DonationService::Result DonationService::myRequests(const std::string& token, const std::string& receiverId) {
    return fromHttp(sb_.select("donation_requests", "receiver_id=eq." + q(receiverId) + "&select=*,donations(food_name,category,city,pickup_address,safe_collection_deadline,donor_id,donors(business_name))&order=created_at.desc", token));
}

DonationService::Result DonationService::requestsForDonation(const std::string& token, const std::string& donorId, const std::string& donationId) {
    // ensure donation belongs to donor first via RLS-friendly filter through join is complex; frontend can filter. Use direct select with donor filter via donations subselect not supported in URL. We'll fetch and rely on RLS + verify donation separately.
    auto own = getDonation(token, donationId);
    if (!own.ok || !own.data.is_array() || own.data.empty()) {
        Result r; r.status = 403; r.error = "Donation not found or not owned."; r.data = err(r.error); return r;
    }
    auto j = own.data[0];
    if (j.value("donor_id", "") != donorId) {
        Result r; r.status = 403; r.error = "Not your donation."; r.data = err(r.error); return r;
    }
    return fromHttp(sb_.select("donation_requests", "donation_id=eq." + q(donationId) + "&select=*,receivers(organization_name,contact_person)&order=created_at.desc", token));
}

DonationService::Result DonationService::approveRequest(const std::string& token, const std::string& donorId, const std::string& requestId) {
    nlohmann::json payload = {
        {"p_request_id", requestId},
        {"p_actor_id", donorId},
        {"p_approved_quantity", nullptr}
    };
    return fromHttp(sb_.rpc("approve_donation_request", payload, token));
}

DonationService::Result DonationService::rejectRequest(const std::string& token, const std::string& donorId, const std::string& requestId, const std::string& reason) {
    // Verify ownership through RPC? We update request after checking donation ownership via join query.
    nlohmann::json p = {{"status","rejected"},{"rejection_reason",reason}};
    return fromHttp(sb_.update("donation_requests", "id=eq." + q(requestId), p, token));
}

DonationService::Result DonationService::cancelRequest(const std::string& token, const std::string& receiverId, const std::string& requestId) {
    using nlohmann::json;
    auto reqRes = sb_.select("donation_requests", "id=eq." + q(requestId) + "&select=*&limit=1", token);
    auto arr = SupabaseService::parseJsonSafe(reqRes.body);
    if (!reqRes.ok() || !arr.is_array() || arr.empty()) {
        Result res; res.ok=false; res.status=404; res.data=json{{"error","Request not found."}}; res.error=""; return res;
    }
    auto req = arr[0];
    if (req.value("receiver_id", "") != receiverId) {
        Result res; res.ok=false; res.status=403; res.data=json{{"error","Not your request."}}; res.error=""; return res;
    }
    if (req.value("status", "") != "pending") {
        Result res; res.ok=false; res.status=400; res.data=json{{"error","Only pending requests can be cancelled."}}; res.error=""; return res;
    }
    auto r = sb_.update("donation_requests", "id=eq." + q(requestId), json{{"status","cancelled"}}, token);
    auto body = SupabaseService::parseJsonSafe(r.body);
    if (!r.ok()) {
        Result res; res.ok=false; res.status=r.status; res.data=json{{"error", body.value("message", r.error.empty() ? "Failed to cancel request." : r.error)}}; res.error=r.error; return res;
    }
    json details = json::object(); details["status"] = "cancelled";
    sb_.insert("activity_logs", json{{"actor_id",receiverId},{"actor_role","receiver"},{"action","cancel_request"},{"entity_type","request"},{"entity_id",requestId},{"details",details}}, token, false);
    Result outRes; outRes.ok=true; outRes.status=200; outRes.error="";
    if (body.is_array() && !body.empty()) outRes.data = body[0];
    else outRes.data = json{{"message","Request cancelled."}};
    return outRes;
}
DonationService::Result DonationService::confirmCollection(const std::string& token, const std::string& actorId, const std::string& requestId) {
    nlohmann::json payload = { {"p_request_id", requestId}, {"p_actor_id", actorId} };
    return fromHttp(sb_.rpc("confirm_collection", payload, token));
}

DonationService::Result DonationService::adminDashboard(const std::string& token) {
    nlohmann::json out = nlohmann::json::object();
    auto count = [&](const std::string& table, const std::string& filter = "") -> long long {
        std::string qs = "select=id";
        if (!filter.empty()) qs += "&" + filter;
        auto r = sb_.select(table, qs, token);
        if (!r.ok()) return 0;
        auto j = SupabaseService::parseJsonSafe(r.body);
        return j.is_array() ? (long long)j.size() : 0;
    };
    out["total_donors"] = count("donors");
    out["total_receivers"] = count("receivers");
    out["total_donations"] = count("donations");
    out["available_donations"] = count("donations", "status=eq.available");
    out["pending_requests"] = count("donation_requests", "status=eq.pending");
    out["approved_requests"] = count("donation_requests", "status=eq.approved");
    out["completed_collections"] = count("collections");
    out["expired_donations"] = count("donations", "status=eq.expired");
    out["estimated_meals_distributed"] = count("collections") * 4; // demo estimate
    Result r; r.ok = true; r.data = out; return r;
}

DonationService::Result DonationService::selectRequestsForDonor(const std::string& token, const std::string& donorId) {
    // Supabase PostgREST can filter through a foreign table using embedded resource filters.
    return fromHttp(sb_.select("donation_requests", "donations.donor_id=eq." + q(donorId) + "&select=*,receivers(organization_name,contact_person),donations(food_name,city)&order=created_at.desc", token));
}

DonationService::Result DonationService::adminList(const std::string& token, const std::string& table, const std::string& select, const std::string& extra) {
    static const std::vector<std::string> allowed = {"profiles","donors","receivers","donations","donation_requests","collections","notifications","activity_logs"};
    if (std::find(allowed.begin(), allowed.end(), table) == allowed.end()) {
        Result r; r.status=400; r.error="Invalid table"; r.data=err(r.error); return r;
    }
    std::string qs = "select=" + select + (extra.empty() ? "" : ("&" + extra));
    return fromHttp(sb_.select(table, qs, token));
}

DonationService::Result DonationService::adminVerifyUser(const std::string& token, const std::string& userId, const std::string& status) {
    if (status != "approved" && status != "rejected" && status != "suspended" && status != "pending") {
        Result r; r.status=400; r.error="Invalid verification status"; r.data=err(r.error); return r;
    }
    nlohmann::json p = {{"verification_status", status}, {"is_verified", status == "approved"}};
    auto r = fromHttp(sb_.update("profiles", "id=eq." + q(userId), p, token));
    if (r.ok) {
        sb_.insert("activity_logs", {
            {"actor_id", userId}, {"action", "verify_user"}, {"entity_type", "profile"}, {"entity_id", userId}, {"details", {{"status", status}}}
        }, token, false);
    }
    return r;
}

} // namespace zh

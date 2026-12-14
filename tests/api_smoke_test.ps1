# Zero Hunger API smoke test (demo mode)
# Run while the server is listening on http://localhost:8080
$ErrorActionPreference = "Stop"
$base = "http://localhost:8080"

function Request($method, $path, $token, $body) {
    $headers = @{}
    if ($token) { $headers["Authorization"] = "Bearer $token" }
    $params = @{ Uri = "$base$path"; Method = $method; Headers = $headers; UseBasicParsing = $true }
    if ($body) { $params["Body"] = $body; $params["ContentType"] = "application/json" }
    try {
        $r = Invoke-WebRequest @params
        $text = if ($r.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($r.Content) } else { [string]$r.Content }
        return @{ status = [int]$r.StatusCode; body = $text }
    } catch {
        $resp = $_.Exception.Response
        if ($resp) {
            $stream = $resp.GetResponseStream()
            $reader = New-Object System.IO.StreamReader($stream)
            $text = $reader.ReadToEnd()
            return @{ status = [int]$resp.StatusCode; body = $text }
        }
        return @{ status = 0; body = $_.Exception.Message }
    }
}

function J($text) { if ($text) { return $text | ConvertFrom-Json } else { return $null } }

$pass = 0; $fail = 0
function Check($name, $result, $expectedStatus) {
    $ok = ($result.status -eq $expectedStatus)
    if ($ok) { Write-Host "[PASS] $name -> $($result.status)"; $script:pass++ }
    else { Write-Host "[FAIL] $name -> $($result.status) (expected $expectedStatus): $($result.body)"; $script:fail++ }
}
function CheckTrue($name, $condition) {
    if ($condition) { Write-Host "[PASS] $name"; $script:pass++ }
    else { Write-Host "[FAIL] $name"; $script:fail++ }
}

Write-Host "=== Health / Config ==="
$health = Request "GET" "/api/health" $null $null; Check "GET /api/health" $health 200
$config = Request "GET" "/api/config" $null $null; Check "GET /api/config" $config 200
$cfg = J $config.body
$socialKeys = @()
if ($cfg.social_links) { $socialKeys = @($cfg.social_links.PSObject.Properties.Name) }
CheckTrue "Config exposes social link keys without secrets" (($socialKeys -contains "email") -and ($socialKeys -contains "facebook") -and ($socialKeys -contains "instagram") -and ($socialKeys -contains "x"))

Write-Host "=== Public preview ==="
$pubStats = Request "GET" "/api/public/stats" $null $null; Check "GET /api/public/stats" $pubStats 200
$pubDon = Request "GET" "/api/public/donations" $null $null; Check "GET /api/public/donations" $pubDon 200
$pubJson = J $pubDon.body
$items = @()
if ($pubJson.items) { $items = @($pubJson.items) }
$previewText = $pubDon.body.ToLowerInvariant()
$leaked = @("pickup_address", "donor_id", "receiver_id", "phone", "contact", "notes") | Where-Object { $previewText -match ('"' + $_ + '"') }
CheckTrue "Public donations contain sanitized fields only" ($leaked.Count -eq 0 -and $items.Count -gt 0)
$insights = Request "GET" "/api/app-insights" $null $null; Check "GET /api/app-insights" $insights 200
$ins = J $insights.body
$insKeys = @()
if ($ins) { $insKeys = @($ins.PSObject.Properties.Name) }
CheckTrue "Insights expose pending_request_queue and expiry_watchlist" (($insKeys -contains "pending_request_queue") -and ($insKeys -contains "expiry_watchlist") -and (@($ins.structures_used).Count -gt 0))

Write-Host "=== Auth ==="
$admin = Request "POST" "/api/auth/login" $null '{"email":"admin@zerohunger.local","password":"admin123"}'; Check "Admin login" $admin 200
$donor = Request "POST" "/api/auth/login" $null '{"email":"donor1@zerohunger.demo","password":"demo123"}'; Check "Donor login" $donor 200
$recv  = Request "POST" "/api/auth/login" $null '{"email":"receiver1@zerohunger.demo","password":"demo123"}'; Check "Receiver login" $recv 200
$bad   = Request "POST" "/api/auth/login" $null '{"email":"admin@zerohunger.local","password":"wrong"}'; Check "Bad password rejected" $bad 401
$spoof = Request "POST" "/api/auth/login" $null '{"email":"donor1@zerohunger.demo","password":"demo123","expected_role":"admin"}'; Check "Frontend role spoof rejected" $spoof 403

$at = (J $admin.body).access_token
$dt = (J $donor.body).access_token
$rt = (J $recv.body).access_token

$me = Request "GET" "/api/auth/me" $dt $null; Check "GET /api/auth/me" $me 200
$meJson = J $me.body
CheckTrue "Auth me resolves role on server" ($meJson.role -eq "donor")

$prof = Request "PUT" "/api/profile" $dt '{"full_name":"Ali Raza","city":"Islamabad","phone":"+92 300 0000000","role":"admin","is_verified":false,"verification_status":"suspended"}'; Check "PUT /api/profile" $prof 200
$profJson = J $prof.body
CheckTrue "Profile update ignores role and verification fields" (($profJson.role -eq "donor") -and ($profJson.is_verified -eq $true) -and ($profJson.verification_status -eq "approved"))

$google = Request "POST" "/api/auth/google" $null '{}'; Check "POST /api/auth/google" $google 200
$forgot = Request "POST" "/api/auth/forgot-password" $null '{"email":"donor1@zerohunger.demo"}'; Check "POST /api/auth/forgot-password" $forgot 200
$reset = Request "POST" "/api/auth/reset-password" $null '{"access_token":"invalid","password":"newpass123"}'; Check "POST /api/auth/reset-password rejects invalid token" $reset 400

Write-Host "=== Donor ==="
$dash = Request "GET" "/api/donor/dashboard" $dt $null; Check "Donor dashboard" $dash 200
$mine = Request "GET" "/api/donations/my" $dt $null; Check "My donations" $mine 200
$newd = Request "POST" "/api/donations" $dt '{"food_name":"Test Rice","category":"Grains","quantity":10,"unit":"kg","city":"Islamabad","address":"Test St","safe_collection_deadline":"2026-12-31T12:00:00Z","food_safety_confirmed":true}'; Check "Create donation" $newd 201
$did = (J $newd.body).id
if ($did) {
  $upd = Request "PUT" "/api/donations/$did" $dt '{"quantity":8,"food_condition":"Sealed","pickup_time":"2026-12-15T10:00:00Z","instructions":"Call on arrival"}'; Check "Update donation" $upd 200
  $rq = Request "GET" "/api/donations/$did/requests" $dt $null; Check "Donation requests" $rq 200
}
$up = Request "POST" "/api/upload" $dt '{"file_name":"test photo.jpg","content_type":"image/jpeg","base64":"aGVsbG8="}'; Check "Photo upload (demo)" $up 200

Write-Host "=== Receiver ==="
$rdash = Request "GET" "/api/receiver/dashboard" $rt $null; Check "Receiver dashboard" $rdash 200
$list  = Request "GET" "/api/donations" $rt $null; Check "List donations" $list 200
if ($did) {
  $overBody = @{ donation_id = $did; requested_quantity = 999; message = "Over request" } | ConvertTo-Json -Compress
  $over = Request "POST" "/api/requests" $rt $overBody; Check "Over-request rejected" $over 400
  $reqBody = @{ donation_id = $did; requested_quantity = 2; message = "Please" } | ConvertTo-Json -Compress
  $req2 = Request "POST" "/api/requests" $rt $reqBody; Check "Create request" $req2 201
  $reqId = (J $req2.body).id
}
$myreq = Request "GET" "/api/requests/my" $rt $null; Check "My requests" $myreq 200
$rec   = Request "GET" "/api/recommendations?category=Grains&city=Islamabad&quantity=2" $rt $null; Check "Recommendations" $rec 200
$notif = Request "GET" "/api/notifications" $rt $null; Check "Notifications" $notif 200
if ($reqId) {
  $cancel = Request "PUT" "/api/requests/$reqId/cancel" $rt '{}'; Check "Receiver cancels own request" $cancel 200
}
if ($did) {
  $del = Request "DELETE" "/api/donations/$did" $dt $null; Check "Delete donation" $del 200
}

Write-Host "=== Admin ==="
$adash = Request "GET" "/api/admin/dashboard" $at $null; Check "Admin dashboard" $adash 200
foreach ($p in @("donors","receivers","donations","requests","activity")) {
  $r = Request "GET" "/api/admin/$p" $at $null; Check "Admin list $p" $r 200
}
$users = Request "GET" "/api/admin/users" $at $null; Check "Admin user management list" $users 200
$disputes = Request "GET" "/api/admin/disputes" $at $null; Check "Admin disputes list" $disputes 200
$nonAdmin = Request "GET" "/api/admin/users" $dt $null; Check "Non-admin denied user management" $nonAdmin 403

$suffix = [guid]::NewGuid().ToString("N").Substring(0,8)
$regBody = @{ role = "receiver"; full_name = "Smoke Test User"; email = "smoke-$suffix@zerohunger.demo"; password = "demo123" } | ConvertTo-Json -Compress
$reg = Request "POST" "/api/auth/register" $null $regBody
if ($reg.status -eq 200 -or $reg.status -eq 201) { Write-Host "[PASS] Register temporary user -> $($reg.status)"; $pass++ }
else { Write-Host "[FAIL] Register temporary user -> $($reg.status) (expected 200/201): $($reg.body)"; $fail++ }
$newId = (J $reg.body).id
if ($newId) {
  $verify = Request "PUT" "/api/admin/users/$newId/verify" $at '{"status":"approved"}'; Check "Admin verify user" $verify 200
  $suspend = Request "PUT" "/api/admin/users/$newId/suspend" $at '{}'; Check "Admin suspend user" $suspend 200
}

Write-Host "=== DSA Lab ==="
$algos = Request "GET" "/api/dsa/algorithms" $null $null; Check "List algorithms" $algos 200
$dsa = @(
  @{ p="/api/dsa/linked-list/insert"; b='{"values":[1,2,3],"value":9,"position":"front"}' },
  @{ p="/api/dsa/linked-list/delete"; b='{"values":[1,2,3],"value":2}' },
  @{ p="/api/dsa/linked-list/search"; b='{"values":[1,2,3],"value":3}' },
  @{ p="/api/dsa/linked-list/display"; b='{"values":[1,2,3]}' },
  @{ p="/api/dsa/queue/enqueue"; b='{"values":["a","b"],"value":"c"}' },
  @{ p="/api/dsa/queue/dequeue"; b='{"values":["a","b"]}' },
  @{ p="/api/dsa/queue/peek"; b='{"values":["a","b"]}' },
  @{ p="/api/dsa/queue/display"; b='{"values":["a","b"]}' },
  @{ p="/api/dsa/priority-queue/insert"; b='{"donations":[{"id":"a","minutes_until_expiry":60}],"id":"b","minutes_until_expiry":15}' },
  @{ p="/api/dsa/priority-queue/extract"; b='{"donations":[{"id":"a","minutes_until_expiry":60},{"id":"b","minutes_until_expiry":15}]}' },
  @{ p="/api/dsa/priority-queue/peek"; b='{"donations":[{"id":"a","minutes_until_expiry":60}]}' },
  @{ p="/api/dsa/priority-queue/display"; b='{"donations":[{"id":"a","minutes_until_expiry":60}]}' },
  @{ p="/api/dsa/hash-table/insert"; b='{"entries":[{"key":"a","value":"1"}],"key":"b","value":"2"}' },
  @{ p="/api/dsa/hash-table/search"; b='{"entries":[{"key":"a","value":"1"}],"key":"a"}' },
  @{ p="/api/dsa/hash-table/delete"; b='{"entries":[{"key":"a","value":"1"}],"key":"a"}' },
  @{ p="/api/dsa/hash-table/display"; b='{"entries":[{"key":"a","value":"1"}]}' },
  @{ p="/api/dsa/sorting/run"; b='{"values":[5,3,8,1],"algorithm":"merge"}' },
  @{ p="/api/dsa/searching/run"; b='{"values":[5,3,8,1],"target":8,"algorithm":"linear"}' },
  @{ p="/api/dsa/graph/bfs"; b='{"start":"Islamabad"}' },
  @{ p="/api/dsa/graph/dfs"; b='{"start":"Islamabad"}' },
  @{ p="/api/dsa/graph/dijkstra"; b='{"start":"Islamabad","target":"Lahore"}' },
  @{ p="/api/dsa/graph/display"; b='{}' },
  @{ p="/api/dsa/stack/push"; b='{"values":["a"],"value":"b"}' },
  @{ p="/api/dsa/stack/pop"; b='{"values":["a","b"]}' },
  @{ p="/api/dsa/stack/peek"; b='{"values":["a","b"]}' },
  @{ p="/api/dsa/stack/display"; b='{"values":["a","b"]}' }
)
foreach ($t in $dsa) { $r = Request "POST" $t.p $null $t.b; Check "POST $($t.p)" $r 200 }

Write-Host ""
Write-Host "=== RESULTS: $pass passed, $fail failed ==="
if ($fail -gt 0) { exit 1 }

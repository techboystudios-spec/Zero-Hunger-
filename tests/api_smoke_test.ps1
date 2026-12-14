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

$pass = 0; $fail = 0
function Check($name, $result, $expectedStatus) {
    $ok = ($result.status -eq $expectedStatus)
    if ($ok) { Write-Host "[PASS] $name -> $($result.status)"; $script:pass++ }
    else { Write-Host "[FAIL] $name -> $($result.status) (expected $expectedStatus): $($result.body)"; $script:fail++ }
}

Write-Host "=== Health / Config ==="
$health = Request "GET" "/api/health" $null $null; Check "GET /api/health" $health 200
$config = Request "GET" "/api/config" $null $null; Check "GET /api/config" $config 200

Write-Host "=== Auth ==="
$admin = Request "POST" "/api/auth/login" $null '{"email":"admin@zerohunger.local","password":"admin123"}'; Check "Admin login" $admin 200
$donor = Request "POST" "/api/auth/login" $null '{"email":"donor1@zerohunger.demo","password":"demo123"}'; Check "Donor login" $donor 200
$recv  = Request "POST" "/api/auth/login" $null '{"email":"receiver1@zerohunger.demo","password":"demo123"}'; Check "Receiver login" $recv 200
$bad   = Request "POST" "/api/auth/login" $null '{"email":"admin@zerohunger.local","password":"wrong"}'; Check "Bad password rejected" $bad 401

$at = ($admin.body | ConvertFrom-Json).access_token
$dt = ($donor.body | ConvertFrom-Json).access_token
$rt = ($recv.body | ConvertFrom-Json).access_token

$me = Request "GET" "/api/auth/me" $at $null; Check "GET /api/auth/me" $me 200

Write-Host "=== Donor ==="
$dash = Request "GET" "/api/donor/dashboard" $dt $null; Check "Donor dashboard" $dash 200
$mine = Request "GET" "/api/donations/my" $dt $null; Check "My donations" $mine 200
$newd = Request "POST" "/api/donations" $dt '{"food_name":"Test Rice","category":"grains","quantity":10,"unit":"kg","city":"Islamabad","address":"Test St","safe_collection_deadline":"2026-12-31T12:00:00Z","food_safety_confirmed":true}'; Check "Create donation" $newd 201
$did = ($newd.body | ConvertFrom-Json).id
if ($did) {
  $upd = Request "PUT" "/api/donations/$did" $dt '{"quantity":8}'; Check "Update donation" $upd 200
  $rq = Request "GET" "/api/donations/$did/requests" $dt $null; Check "Donation requests" $rq 200
  $del = Request "DELETE" "/api/donations/$did" $dt $null; Check "Delete donation" $del 200
}

$up = Request "POST" "/api/upload" $dt '{"file_name":"test photo.jpg","content_type":"image/jpeg","base64":"aGVsbG8="}'; Check "Photo upload (demo)" $up 200

Write-Host "=== Receiver ==="
$rdash = Request "GET" "/api/receiver/dashboard" $rt $null; Check "Receiver dashboard" $rdash 200
$list  = Request "GET" "/api/donations" $rt $null; Check "List donations" $list 200
$req2  = Request "POST" "/api/requests" $rt '{"donation_id":"don-1","requested_quantity":2,"message":"Please"}'; Check "Create request" $req2 201
$myreq = Request "GET" "/api/requests/my" $rt $null; Check "My requests" $myreq 200
$rec   = Request "GET" "/api/recommendations?category=grains&city=Islamabad&quantity=2" $rt $null; Check "Recommendations" $rec 200
$notif = Request "GET" "/api/notifications" $rt $null; Check "Notifications" $notif 200

Write-Host "=== Admin ==="
$adash = Request "GET" "/api/admin/dashboard" $at $null; Check "Admin dashboard" $adash 200
foreach ($p in @("donors","receivers","donations","requests","activity")) {
  $r = Request "GET" "/api/admin/$p" $at $null; Check "Admin list $p" $r 200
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

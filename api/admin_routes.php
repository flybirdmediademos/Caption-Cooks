<?php
// Caption Cook — Admin & Ops PHP Routes (included from api/index.php)

function cc_handle_admin(string $route, string $method): bool {
    $pdo = cc_db();

    // Kitchen orders
    if ($route === 'kitchen/orders' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN', 'KITCHEN_STAFF']);
        $rows = $pdo->query("
            SELECT o.*, u.name AS userName, u.email AS userEmail, u.phone AS userPhone
            FROM `Order` o
            INNER JOIN `User` u ON u.id = o.userId
            WHERE o.status IN ('ORDER_CONFIRMED', 'PREPARING_FOOD', 'FOOD_READY')
            ORDER BY FIELD(o.priority, 'URGENT', 'HIGH', 'NORMAL'), o.createdAt ASC
        ")->fetchAll();
        cc_json(['orders' => cc_hydrate_orders($rows, true)]);
    }

    // Print Jobs (KOT)
    if ($route === 'print-jobs') {
        $user = cc_require_roles(['SUPER_ADMIN', 'KITCHEN_STAFF']);
        if ($method === 'GET') {
            $rows = $pdo->query("
                SELECT pj.*, o.orderNumber, o.status AS orderStatus, o.orderType
                FROM `PrintJob` pj
                INNER JOIN `Order` o ON o.id = pj.orderId
                ORDER BY pj.createdAt DESC LIMIT 80
            ")->fetchAll();
            $out = array_map(function ($r) {
                $r['order'] = ['orderNumber' => $r['orderNumber'], 'status' => $r['orderStatus'], 'orderType' => $r['orderType']];
                $r['isSimulated'] = (bool) $r['isSimulated'];
                return $r;
            }, $rows);
            cc_json(['printJobs' => $out]);
        }
        if ($method === 'POST') {
            $b = cc_body();
            $action = $b['action'] ?? '';
            if ($action === 'RETRY' && !empty($b['jobId'])) {
                $pdo->prepare("UPDATE `PrintJob` SET `status` = 'PRINTED', `attempts` = `attempts` + 1, `errorMessage` = NULL, `printedBy` = ?, `printedAt` = ?, `updatedAt` = ? WHERE `id` = ?")
                    ->execute([$user['name'], cc_now(), cc_now(), $b['jobId']]);
                $st = $pdo->prepare('SELECT * FROM `PrintJob` WHERE `id` = ?');
                $st->execute([$b['jobId']]);
                cc_json(['printJob' => $st->fetch()]);
            }
            $width = ($b['paperWidth'] ?? '80mm') === '58mm' ? '58mm' : '80mm';
            $simFail = cc_bool($b['simulateFailure'] ?? false);
            if ($action === 'TEST') {
                $latest = $pdo->query('SELECT `id` FROM `Order` ORDER BY `createdAt` DESC LIMIT 1')->fetch();
                if (!$latest) cc_json(['error' => 'No order available for test print.'], 400);
                cc_json(cc_create_kot($latest['id'], true, 'TEST_PRINT (' . $user['name'] . ')', $width, $simFail));
            }
            if (empty($b['orderId'])) cc_json(['error' => 'orderId required'], 400);
            cc_json(cc_create_kot($b['orderId'], $action === 'REPRINT', $user['name'], $width, $simFail));
        }
        return true;
    }

    // Delivery Dashboard
    if ($route === 'delivery/dashboard' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN', 'DELIVERY_MANAGER']);
        $awaitingRows = $pdo->query("
            SELECT o.*, u.name AS userName, u.phone AS userPhone
            FROM `Order` o
            INNER JOIN `User` u ON u.id = o.userId
            LEFT JOIN `DeliveryBooking` db ON db.orderId = o.id
            WHERE o.orderType = 'DELIVERY'
              AND o.status IN ('ORDER_CONFIRMED', 'PREPARING_FOOD', 'FOOD_READY')
              AND db.id IS NULL
            ORDER BY o.createdAt ASC
        ")->fetchAll();
        $awaiting = cc_hydrate_orders($awaitingRows, false);
        foreach ($awaiting as &$ao) {
            $qs = $pdo->prepare("SELECT dq.*, dp.name AS pName FROM `DeliveryQuotation` dq INNER JOIN `DeliveryPartner` dp ON dp.id = dq.partnerId WHERE dq.orderId = ? ORDER BY dq.estimatedCost ASC");
            $qs->execute([$ao['id']]);
            $ao['deliveryQuotations'] = array_map(function ($q) {
                $q['estimatedCost'] = (float) $q['estimatedCost'];
                $q['pickupMins'] = (int) $q['pickupMins'];
                $q['deliveryMins'] = (int) $q['deliveryMins'];
                $q['isAvailable'] = (bool) $q['isAvailable'];
                $q['partner'] = ['name' => $q['pName']];
                return $q;
            }, $qs->fetchAll());
        }
        unset($ao);

        $activeRows = $pdo->query("
            SELECT db.*, dp.name AS pName, o.orderNumber, o.deliveryAreaName, u.name AS uName
            FROM `DeliveryBooking` db
            INNER JOIN `DeliveryPartner` dp ON dp.id = db.partnerId
            INNER JOIN `Order` o ON o.id = db.orderId
            INNER JOIN `User` u ON u.id = o.userId
            WHERE db.status IN ('ASSIGNED', 'RIDER_AT_RESTAURANT', 'PICKED_UP', 'OUT_FOR_DELIVERY')
            ORDER BY db.assignedAt DESC
        ")->fetchAll();
        $active = array_map(function ($r) {
            $r['quotedCost'] = (float) $r['quotedCost'];
            $r['progressPct'] = (int) $r['progressPct'];
            $r['partner'] = ['name' => $r['pName']];
            $r['order'] = ['id' => $r['orderId'], 'orderNumber' => $r['orderNumber'], 'deliveryAreaName' => $r['deliveryAreaName'], 'user' => ['name' => $r['uName']]];
            return $r;
        }, $activeRows);

        $partners = $pdo->query('SELECT * FROM `DeliveryPartner` ORDER BY `priorityRank` ASC')->fetchAll();
        $statsRows = $pdo->query('SELECT `partnerId`, `status`, `quotedCost` FROM `DeliveryBooking`')->fetchAll();
        $sMap = [];
        foreach ($statsRows as $sr) {
            $pid = $sr['partnerId'];
            if (!isset($sMap[$pid])) $sMap[$pid] = ['total' => 0, 'delivered' => 0, 'failed' => 0, 'totalCost' => 0];
            $sMap[$pid]['total']++;
            if ($sr['status'] === 'DELIVERED') $sMap[$pid]['delivered']++;
            if (in_array($sr['status'], ['FAILED', 'CANCELLED'], true)) $sMap[$pid]['failed']++;
            $sMap[$pid]['totalCost'] += (float) $sr['quotedCost'];
        }
        $partnerOut = array_map(function ($p) use ($sMap) {
            $st = $sMap[$p['id']] ?? ['total' => 0, 'delivered' => 0, 'failed' => 0, 'totalCost' => 0];
            $st['avgCost'] = $st['total'] > 0 ? round($st['totalCost'] / $st['total']) : 0;
            $p['isEnabled'] = (bool) $p['isEnabled'];
            $p['isSimulated'] = (bool) $p['isSimulated'];
            $p['baseCost'] = (float) $p['baseCost'];
            $p['costPerKm'] = (float) $p['costPerKm'];
            $p['stats'] = $st;
            return $p;
        }, $partners);

        $areas = $pdo->query('SELECT * FROM `DeliveryArea` ORDER BY `name` ASC')->fetchAll();
        $settings = cc_settings();
        cc_json([
            'awaitingOrders' => $awaiting,
            'activeBookings' => $active,
            'completedBookings' => [],
            'failedBookings' => [],
            'partners' => $partnerOut,
            'areas' => $areas,
            'selectionMode' => $settings['deliverySelectionMode'],
        ]);
    }

    // Delivery Quote / Auto-Assign / Rider Progress
    if ($route === 'delivery/assign') {
        $user = cc_require_roles(['SUPER_ADMIN', 'DELIVERY_MANAGER']);
        $b = cc_body();
        if ($method === 'POST') {
            $orderId = $b['orderId'] ?? '';
            if (!$orderId) cc_json(['error' => 'orderId required'], 400);
            $dist = (float) ($b['distanceKm'] ?? 3.8);

            if (($b['action'] ?? '') === 'QUOTE') {
                $pdo->prepare('DELETE FROM `DeliveryQuotation` WHERE `orderId` = ? AND `isSelected` = 0')->execute([$orderId]);
                $partners = $pdo->query('SELECT * FROM `DeliveryPartner` WHERE `isEnabled` = 1 ORDER BY `priorityRank` ASC')->fetchAll();
                $quotes = [];
                foreach ($partners as $p) {
                    $cost = round((float) $p['baseCost'] + $dist * (float) $p['costPerKm']);
                    $travel = (int) round(($dist / max(10, (float) $p['avgSpeedKmph'])) * 60);
                    $delMins = (int) $p['avgPickupMins'] + $travel + 4;
                    $qid = cc_id('dlq');
                    $avail = $p['healthStatus'] !== 'DOWN' ? 1 : 0;
                    $pdo->prepare('INSERT INTO `DeliveryQuotation` (`id`, `orderId`, `partnerId`, `estimatedCost`, `pickupMins`, `deliveryMins`, `distanceKm`, `isAvailable`, `isSelected`, `selectionScore`, `isSimulated`, `rawResponseJson`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)')
                        ->execute([$qid, $orderId, $p['id'], $cost, (int) $p['avgPickupMins'], $delMins, $dist, $avail, (int) $p['isSimulated'], '{}', cc_now()]);
                    $quotes[] = ['id' => $qid, 'partnerId' => $p['id'], 'estimatedCost' => $cost, 'pickupMins' => (int) $p['avgPickupMins'], 'deliveryMins' => $delMins, 'isAvailable' => (bool) $avail, 'partner' => $p];
                }
                cc_json(['quotations' => $quotes]);
            }

            // Auto-select or manual assign
            $mode = $b['mode'] ?? 'BALANCED';
            $qs = $pdo->prepare('SELECT dq.*, dp.name AS pName, dp.code AS pCode, dp.reliabilityPct, dp.isSimulated FROM `DeliveryQuotation` dq INNER JOIN `DeliveryPartner` dp ON dp.id = dq.partnerId WHERE dq.orderId = ? AND dq.isAvailable = 1');
            $qs->execute([$orderId]);
            $avail = $qs->fetchAll();
            if (!$avail) {
                $partners = $pdo->query("SELECT * FROM `DeliveryPartner` WHERE `isEnabled` = 1 AND `healthStatus` != 'DOWN' ORDER BY `priorityRank` ASC")->fetchAll();
                foreach ($partners as $p) {
                    $cost = round((float) $p['baseCost'] + $dist * (float) $p['costPerKm']);
                    $travel = (int) round(($dist / max(10, (float) $p['avgSpeedKmph'])) * 60);
                    $delMins = (int) $p['avgPickupMins'] + $travel + 4;
                    $qid = cc_id('dlq');
                    $pdo->prepare('INSERT INTO `DeliveryQuotation` (`id`, `orderId`, `partnerId`, `estimatedCost`, `pickupMins`, `deliveryMins`, `distanceKm`, `isAvailable`, `isSelected`, `selectionScore`, `isSimulated`, `rawResponseJson`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, 0, 1, "{}", ?)')
                        ->execute([$qid, $orderId, $p['id'], $cost, (int) $p['avgPickupMins'], $delMins, $dist, cc_now()]);
                    $avail[] = ['id' => $qid, 'partnerId' => $p['id'], 'estimatedCost' => $cost, 'pickupMins' => (int) $p['avgPickupMins'], 'deliveryMins' => $delMins, 'pName' => $p['name'], 'pCode' => $p['code'], 'reliabilityPct' => (float) $p['reliabilityPct'], 'isSimulated' => 1];
                }
            }
            if (!$avail) cc_json(['error' => 'No enabled delivery partners available.'], 400);

            $chosen = $avail[0];
            if ($mode === 'MANUAL' && !empty($b['manualPartnerId'])) {
                foreach ($avail as $q) if ($q['partnerId'] === $b['manualPartnerId']) $chosen = $q;
            } elseif ($mode === 'LOWEST_COST') {
                usort($avail, function ($a, $b) { return $a['estimatedCost'] <=> $b['estimatedCost']; });
                $chosen = $avail[0];
            } elseif ($mode === 'FASTEST') {
                usort($avail, function ($a, $b) { return $a['deliveryMins'] <=> $b['deliveryMins']; });
                $chosen = $avail[0];
            } else {
                $maxC = max(1, max(array_column($avail, 'estimatedCost')));
                $maxT = max(1, max(array_column($avail, 'deliveryMins')));
                $bestScore = -1;
                foreach ($avail as $q) {
                    $sc = (1 - $q['estimatedCost'] / ($maxC * 1.15)) * 0.45 + (1 - $q['deliveryMins'] / ($maxT * 1.15)) * 0.4 + ((float) $q['reliabilityPct'] / 100) * 0.15;
                    if ($sc > $bestScore) { $bestScore = $sc; $chosen = $q; }
                }
            }

            $riders = [
                ['Ramesh Naik', '90000 10112 (Demo)', 'TS03 EV 4412'],
                ['Suresh Babu', '90000 10224 (Demo)', 'TS03 AB 8831'],
                ['Prakash Rao', '90000 10339 (Demo)', 'TS03 KL 2290'],
                ['Karthik Reddy', '90000 10445 (Demo)', 'TS03 MN 6714'],
            ];
            $rider = $riders[array_rand($riders)];
            $os = $pdo->prepare('SELECT `orderNumber` FROM `Order` WHERE `id` = ?');
            $os->execute([$orderId]);
            $oNo = (string) $os->fetchColumn();

            $bid = cc_id('dlb');
            $now = cc_now();
            $pdo->prepare('DELETE FROM `DeliveryBooking` WHERE `orderId` = ?')->execute([$orderId]);
            $pdo->prepare('INSERT INTO `DeliveryBooking` (`id`, `orderId`, `partnerId`, `externalId`, `selectionMode`, `status`, `quotedCost`, `riderName`, `riderPhone`, `vehicleNumber`, `trackingUrl`, `currentLat`, `currentLng`, `destLat`, `destLng`, `progressPct`, `isSimulated`, `assignedAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 17.9784, 79.5941, 18.0005, 79.5663, 18, 1, ?, ?)')
                ->execute([$bid, $orderId, $chosen['partnerId'], $chosen['pCode'] . '-' . substr((string) time(), -5), $mode, 'ASSIGNED', $chosen['estimatedCost'], $rider[0], $rider[1], $rider[2], '/track/' . $oNo, $now, $now]);
            $pdo->prepare("UPDATE `Order` SET `status` = 'DELIVERY_PARTNER_ASSIGNED', `updatedAt` = ? WHERE `id` = ?")->execute([$now, $orderId]);
            $pdo->prepare('INSERT INTO `OrderStatusHistory` (`id`, `orderId`, `status`, `note`, `actorName`, `actorRole`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([cc_id('osh'), $orderId, 'DELIVERY_PARTNER_ASSIGNED', "Assigned {$chosen['pName']} ({$mode}, ₹{$chosen['estimatedCost']}) [Simulated]", $user['name'], $user['roleName'], $now]);
            cc_send_notif($orderId, 'RIDER_ASSIGNED', ['partnerName' => $chosen['pName'], 'riderName' => $rider[0]]);
            cc_json(['booking' => ['id' => $bid, 'partner' => ['name' => $chosen['pName']], 'quotedCost' => $chosen['estimatedCost'], 'riderName' => $rider[0]]]);
        }
        if ($method === 'PATCH') {
            $bookingId = $b['bookingId'] ?? '';
            $status = $b['status'] ?? '';
            $pctMap = ['ASSIGNED' => 18, 'RIDER_AT_RESTAURANT' => 30, 'PICKED_UP' => 50, 'OUT_FOR_DELIVERY' => 78, 'DELIVERED' => 100];
            $pct = $pctMap[$status] ?? 50;
            $now = cc_now();
            $bs = $pdo->prepare('SELECT * FROM `DeliveryBooking` WHERE `id` = ? LIMIT 1');
            $bs->execute([$bookingId]);
            $bk = $bs->fetch();
            if (!$bk) cc_json(['error' => 'Booking not found'], 404);
            $pdo->prepare('UPDATE `DeliveryBooking` SET `status` = ?, `progressPct` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([$status, $pct, $now, $bookingId]);
            if (in_array($status, ['PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'], true)) {
                $extra = $status === 'DELIVERED' ? ", `deliveredAt` = '{$now}', `paymentStatus` = IF(`paymentMethod` = 'COD', 'PAID', `paymentStatus`)" : '';
                $pdo->prepare("UPDATE `Order` SET `status` = ?, `updatedAt` = ? {$extra} WHERE `id` = ?")->execute([$status, $now, $bk['orderId']]);
                $pdo->prepare('INSERT INTO `OrderStatusHistory` (`id`, `orderId`, `status`, `note`, `actorName`, `actorRole`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?)')
                    ->execute([cc_id('osh'), $bk['orderId'], $status, 'Updated to ' . str_replace('_', ' ', $status), $user['name'], $user['roleName'], $now]);
                if ($status === 'OUT_FOR_DELIVERY') cc_send_notif($bk['orderId'], 'OUT_FOR_DELIVERY');
                if ($status === 'DELIVERED') cc_send_notif($bk['orderId'], 'DELIVERED');
            }
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Delivery Areas
    if ($route === 'delivery/areas') {
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM `DeliveryArea` ORDER BY `name` ASC')->fetchAll();
            foreach ($rows as &$r) {
                $r['isActive'] = (bool) $r['isActive'];
                $r['isPaused'] = (bool) $r['isPaused'];
                $r['minOrderValue'] = (float) $r['minOrderValue'];
                $r['baseDeliveryFee'] = (float) $r['baseDeliveryFee'];
                $r['freeDeliveryThreshold'] = (float) $r['freeDeliveryThreshold'];
                $r['estimatedMins'] = (int) $r['estimatedMins'];
            }
            cc_json(['areas' => $rows]);
        }
        cc_require_roles(['SUPER_ADMIN', 'DELIVERY_MANAGER']);
        $b = cc_body();
        if ($method === 'POST') {
            $pins = is_array($b['pincodes'] ?? null) ? $b['pincodes'] : array_filter(array_map('trim', explode(',', (string) ($b['pincodes'] ?? ''))));
            $id = cc_id('area');
            $now = cc_now();
            $pdo->prepare('INSERT INTO `DeliveryArea` (`id`, `name`, `city`, `pincodesJson`, `radiusKm`, `minOrderValue`, `baseDeliveryFee`, `perKmFee`, `freeDeliveryThreshold`, `estimatedMins`, `isActive`, `isPaused`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, 5, ?, ?, 7, ?, ?, 1, 0, ?, ?)')
                ->execute([$id, trim($b['name'] ?? ''), $b['city'] ?? 'Warangal', json_encode(array_values($pins)), (float) ($b['minOrderValue'] ?? 199), (float) ($b['baseDeliveryFee'] ?? 35), (float) ($b['freeDeliveryThreshold'] ?? 599), (int) ($b['estimatedMins'] ?? 35), $now, $now]);
            cc_json(['area' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && !empty($b['id'])) {
            if (isset($b['isPaused'])) {
                $pdo->prepare('UPDATE `DeliveryArea` SET `isPaused` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isPaused']) ? 1 : 0, cc_now(), $b['id']]);
            }
            if (isset($b['isActive'])) {
                $pdo->prepare('UPDATE `DeliveryArea` SET `isActive` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isActive']) ? 1 : 0, cc_now(), $b['id']]);
            }
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Delivery Partners
    if ($route === 'delivery/partners') {
        cc_require_roles(['SUPER_ADMIN', 'DELIVERY_MANAGER']);
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM `DeliveryPartner` ORDER BY `priorityRank` ASC')->fetchAll();
            foreach ($rows as &$r) { $r['isEnabled'] = (bool) $r['isEnabled']; $r['isSimulated'] = (bool) $r['isSimulated']; }
            cc_json(['partners' => $rows]);
        }
        if ($method === 'PATCH') {
            $b = cc_body();
            if (isset($b['isEnabled'])) $pdo->prepare('UPDATE `DeliveryPartner` SET `isEnabled` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isEnabled']) ? 1 : 0, cc_now(), $b['id']]);
            if (isset($b['healthStatus'])) $pdo->prepare('UPDATE `DeliveryPartner` SET `healthStatus` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([(string) $b['healthStatus'], cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Admin Overview
    if ($route === 'admin/overview' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN', 'STAFF']);
        $range = $_GET['range'] ?? '30d';
        $days = $range === 'today' ? 0 : ($range === 'yesterday' ? 1 : ($range === '7d' ? 6 : 29));
        $startDate = date('Y-m-d 00:00:00', strtotime("-{$days} days"));
        $all = $pdo->query('SELECT `id`, `status`, `paymentMethod`, `grandTotal`, `createdAt` FROM `Order`')->fetchAll();
        $todayStr = date('Y-m-d');
        $todayRev = 0; $totalRev = 0; $todayOrders = 0; $onlineRev = 0; $codRev = 0; $rangeValid = 0; $rangeSum = 0;
        $counts = ['ORDER_PLACED' => 0, 'ORDER_CONFIRMED' => 0, 'PREPARING_FOOD' => 0, 'FOOD_READY' => 0, 'DELIVERY_PARTNER_ASSIGNED' => 0, 'PICKED_UP' => 0, 'OUT_FOR_DELIVERY' => 0, 'DELIVERED' => 0, 'CANCELLED' => 0, 'REFUNDED' => 0];
        $daily = [];
        foreach ($all as $o) {
            $st = $o['status'];
            $counts[$st] = ($counts[$st] ?? 0) + 1;
            $valid = !in_array($st, ['CANCELLED', 'REFUNDED'], true);
            $g = (float) $o['grandTotal'];
            if ($valid) $totalRev += $g;
            if (substr($o['createdAt'], 0, 10) === $todayStr) {
                $todayOrders++;
                if ($valid) $todayRev += $g;
            }
            if ($o['createdAt'] >= $startDate) {
                $dk = substr($o['createdAt'], 0, 10);
                if (!isset($daily[$dk])) $daily[$dk] = ['date' => date('d M', strtotime($dk)), 'revenue' => 0, 'orders' => 0];
                $daily[$dk]['orders']++;
                if ($valid) {
                    $daily[$dk]['revenue'] = round($daily[$dk]['revenue'] + $g);
                    $rangeValid++; $rangeSum += $g;
                    if ($o['paymentMethod'] === 'ONLINE') $onlineRev += $g; else $codRev += $g;
                }
            }
        }
        ksort($daily);
        $best = $pdo->query("SELECT oi.itemName AS name, SUM(oi.quantity) AS qty, ROUND(SUM(oi.lineTotal)) AS revenue FROM `OrderItem` oi INNER JOIN `Order` o ON o.id = oi.orderId WHERE o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY oi.itemName ORDER BY revenue DESC LIMIT 8")->fetchAll();
        $custCount = (int) $pdo->query("SELECT COUNT(*) FROM `User` u INNER JOIN `Role` r ON r.id = u.roleId WHERE r.name = 'CUSTOMER'")->fetchColumn();
        $failedPrints = (int) $pdo->query("SELECT COUNT(*) FROM `PrintJob` WHERE `status` = 'FAILED'")->fetchColumn();
        $activeBookings = (int) $pdo->query("SELECT COUNT(*) FROM `DeliveryBooking` WHERE `status` IN ('ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')")->fetchColumn();
        $recentRows = $pdo->query("SELECT o.*, u.name AS userName, u.phone AS userPhone FROM `Order` o INNER JOIN `User` u ON u.id = o.userId ORDER BY o.createdAt DESC LIMIT 10")->fetchAll();

        cc_json([
            'kpis' => [
                'todayRevenue' => round($todayRev),
                'totalRevenue' => round($totalRev),
                'todayOrders' => $todayOrders,
                'totalOrders' => count($all),
                'pendingOrders' => $counts['ORDER_PLACED'],
                'acceptedOrders' => $counts['ORDER_CONFIRMED'],
                'preparingOrders' => $counts['PREPARING_FOOD'],
                'readyOrders' => $counts['FOOD_READY'],
                'outForDelivery' => $counts['OUT_FOR_DELIVERY'] + $counts['DELIVERY_PARTNER_ASSIGNED'] + $counts['PICKED_UP'],
                'deliveredOrders' => $counts['DELIVERED'],
                'cancelledOrders' => $counts['CANCELLED'],
                'refundedOrders' => $counts['REFUNDED'],
                'totalCustomers' => $custCount,
                'avgOrderValue' => $rangeValid > 0 ? round($rangeSum / $rangeValid) : 0,
                'onlineRevenue' => round($onlineRev),
                'codRevenue' => round($codRev),
                'failedPrints' => $failedPrints,
                'activeBookings' => $activeBookings,
            ],
            'statusCounts' => $counts,
            'revenueSeries' => array_values($daily),
            'bestSellers' => array_map(function ($r) { $r['qty'] = (int) $r['qty']; $r['revenue'] = (float) $r['revenue']; return $r; }, $best),
            'recentOrders' => cc_hydrate_orders($recentRows, false),
        ]);
    }

    // Admin Menu CRUD (with strict negative stock validation!)
    if ($route === 'admin/menu') {
        if ($method === 'GET') {
            cc_require_roles(['SUPER_ADMIN', 'STAFF']);
            $rows = $pdo->query('SELECT m.*, c.name AS categoryName, c.slug AS categorySlug FROM `MenuItem` m INNER JOIN `Category` c ON c.id = m.categoryId ORDER BY c.sortOrder ASC, m.name ASC')->fetchAll();
            cc_json(['items' => cc_hydrate_menu_items($rows)]);
        }
        $user = cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        if ($method === 'POST') {
            $sc = null;
            if (isset($b['stockCount']) && $b['stockCount'] !== '' && $b['stockCount'] !== null) {
                $sc = (int) floor((float) $b['stockCount']);
                if ($sc < 0) cc_json(['error' => 'Stock count cannot be negative.'], 400);
            }
            $id = cc_id('item');
            $now = cc_now();
            $slug = cc_slug($b['name'] ?? 'dish') . '-' . substr((string) time(), -4);
            $pdo->prepare('INSERT INTO `MenuItem` (`id`, `name`, `slug`, `description`, `categoryId`, `isVeg`, `regularPrice`, `discountedPrice`, `imageUrl`, `prepTimeMinutes`, `isAvailable`, `stockCount`, `isBestseller`, `isChefSpecial`, `isTrending`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 0, ?, ?)')
                ->execute([$id, trim($b['name'] ?? ''), $slug, $b['description'] ?? 'Freshly prepared at Caption Cook.', $b['categoryId'], cc_bool($b['isVeg'] ?? false) ? 1 : 0, max(0, (float) ($b['regularPrice'] ?? 0)), !empty($b['discountedPrice']) ? max(0, (float) $b['discountedPrice']) : null, $b['imageUrl'] ?? '/images/dishes/chicken-dum-biryani.jpg', (int) ($b['prepTimeMinutes'] ?? 20), $sc, cc_bool($b['isBestseller'] ?? false) ? 1 : 0, cc_bool($b['isChefSpecial'] ?? false) ? 1 : 0, $now, $now]);
            cc_audit($user, 'CREATE_MENU_ITEM', 'MENU_ITEM', $id, ['name' => $b['name'] ?? '']);
            cc_json(['item' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && !empty($b['id'])) {
            $sets = [];
            $vals = [];
            if (array_key_exists('stockCount', $b)) {
                if ($b['stockCount'] === '' || $b['stockCount'] === null) {
                    $sets[] = '`stockCount` = NULL';
                } else {
                    $sc = (int) floor((float) $b['stockCount']);
                    if ($sc < 0) cc_json(['error' => 'Stock count cannot be negative.'], 400);
                    $sets[] = '`stockCount` = ?'; $vals[] = $sc;
                }
            }
            foreach (['isAvailable', 'isBestseller', 'isChefSpecial', 'isTrending', 'isVeg'] as $bf) {
                if (array_key_exists($bf, $b)) { $sets[] = "`{$bf}` = ?"; $vals[] = cc_bool($b[$bf]) ? 1 : 0; }
            }
            foreach (['regularPrice', 'discountedPrice'] as $nf) {
                if (array_key_exists($nf, $b)) { $sets[] = "`{$nf}` = ?"; $vals[] = $b[$nf] === null || $b[$nf] === '' ? null : max(0, (float) $b[$nf]); }
            }
            if ($sets) {
                $sets[] = '`updatedAt` = ?'; $vals[] = cc_now(); $vals[] = $b['id'];
                $pdo->prepare('UPDATE `MenuItem` SET ' . implode(', ', $sets) . ' WHERE `id` = ?')->execute($vals);
                cc_audit($user, 'UPDATE_MENU_ITEM', 'MENU_ITEM', $b['id'], $b);
            }
            cc_json(['ok' => true]);
        }
        if ($method === 'DELETE' && !empty($_GET['id'])) {
            $pdo->prepare('DELETE FROM `MenuItem` WHERE `id` = ?')->execute([$_GET['id']]);
            cc_audit($user, 'DELETE_MENU_ITEM', 'MENU_ITEM', $_GET['id']);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Categories
    if ($route === 'admin/categories') {
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT c.*, (SELECT COUNT(*) FROM `MenuItem` m WHERE m.categoryId = c.id) AS itemCount FROM `Category` c ORDER BY c.sortOrder ASC')->fetchAll();
            foreach ($rows as &$r) { $r['isActive'] = (bool) $r['isActive']; $r['_count'] = ['items' => (int) $r['itemCount']]; }
            cc_json(['categories' => $rows]);
        }
        cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        if ($method === 'POST') {
            $id = cc_id('cat');
            $pdo->prepare('INSERT INTO `Category` (`id`, `name`, `slug`, `imageUrl`, `isActive`, `isFeatured`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, 1, 0, ?, ?)')
                ->execute([$id, trim($b['name'] ?? ''), cc_slug($b['name'] ?? 'cat'), '/images/dishes/chicken-dum-biryani.jpg', cc_now(), cc_now()]);
            cc_json(['category' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && !empty($b['id'])) {
            $pdo->prepare('UPDATE `Category` SET `isActive` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isActive'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Addons
    if ($route === 'admin/addons') {
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM `Addon` ORDER BY `category` ASC')->fetchAll();
            foreach ($rows as &$r) { $r['price'] = (float) $r['price']; $r['isAvailable'] = (bool) $r['isAvailable']; }
            cc_json(['addons' => $rows]);
        }
        cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        if ($method === 'POST') {
            $id = cc_id('adn');
            $pdo->prepare('INSERT INTO `Addon` (`id`, `name`, `category`, `price`, `isVeg`, `isAvailable`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, 1, 1, ?, ?)')
                ->execute([$id, trim($b['name'] ?? ''), $b['category'] ?? 'Extra', (float) ($b['price'] ?? 30), cc_now(), cc_now()]);
            cc_json(['addon' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && !empty($b['id'])) {
            $pdo->prepare('UPDATE `Addon` SET `isAvailable` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isAvailable'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        if ($method === 'DELETE' && !empty($_GET['id'])) {
            $pdo->prepare('DELETE FROM `Addon` WHERE `id` = ?')->execute([$_GET['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Coupons & Promotions
    if ($route === 'admin/coupons') {
        cc_require_roles(['SUPER_ADMIN']);
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM `Coupon` ORDER BY `createdAt` DESC')->fetchAll();
            foreach ($rows as &$r) { $r['isActive'] = (bool) $r['isActive']; $r['discountValue'] = (float) $r['discountValue']; $r['minOrderValue'] = (float) $r['minOrderValue']; }
            cc_json(['coupons' => $rows]);
        }
        $b = cc_body();
        if ($method === 'POST') {
            $id = cc_id('cpn');
            $pdo->prepare('INSERT INTO `Coupon` (`id`, `code`, `title`, `discountType`, `discountValue`, `minOrderValue`, `usageLimitPerUser`, `usedCount`, `firstOrderOnly`, `validFrom`, `isActive`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, 5, 0, 0, ?, 1, ?, ?)')
                ->execute([$id, strtoupper(trim($b['code'] ?? '')), trim($b['title'] ?? ''), $b['discountType'] ?? 'FLAT', (float) ($b['discountValue'] ?? 0), (float) ($b['minOrderValue'] ?? 0), cc_now(), cc_now(), cc_now()]);
            cc_json(['coupon' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && !empty($b['id'])) {
            $pdo->prepare('UPDATE `Coupon` SET `isActive` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isActive'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    if ($route === 'admin/promotions') {
        if ($method === 'GET') {
            $banners = $pdo->query('SELECT * FROM `Banner` ORDER BY `sortOrder` ASC')->fetchAll();
            $promos = $pdo->query('SELECT * FROM `Promotion` ORDER BY `createdAt` DESC')->fetchAll();
            foreach ($banners as &$x) $x['isActive'] = (bool) $x['isActive'];
            foreach ($promos as &$x) $x['isActive'] = (bool) $x['isActive'];
            cc_json(['banners' => $banners, 'promotions' => $promos]);
        }
        cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        if ($method === 'POST' && ($b['kind'] ?? '') === 'BANNER') {
            $id = cc_id('bnr');
            $pdo->prepare('INSERT INTO `Banner` (`id`, `title`, `imageUrl`, `placement`, `sortOrder`, `isActive`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, 5, 1, ?, ?)')
                ->execute([$id, trim($b['title'] ?? ''), '/images/hero-biryani.jpg', $b['placement'] ?? 'PROMO', cc_now(), cc_now()]);
            cc_json(['banner' => ['id' => $id]], 201);
        }
        if ($method === 'PATCH' && ($b['kind'] ?? '') === 'BANNER') {
            $pdo->prepare('UPDATE `Banner` SET `isActive` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isActive'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Customers CRM
    if ($route === 'admin/customers' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN']);
        $rows = $pdo->query("
            SELECT u.id, u.name, u.email, u.phone, u.createdAt,
                   COUNT(o.id) AS orderCount,
                   COALESCE(SUM(CASE WHEN o.status NOT IN ('CANCELLED','REFUNDED') THEN o.grandTotal ELSE 0 END), 0) AS totalSpent,
                   MAX(o.createdAt) AS lastOrderAt
            FROM `User` u
            INNER JOIN `Role` r ON r.id = u.roleId
            LEFT JOIN `Order` o ON o.userId = u.id
            WHERE r.name = 'CUSTOMER'
            GROUP BY u.id
            ORDER BY totalSpent DESC
        ")->fetchAll();
        foreach ($rows as &$r) { $r['orderCount'] = (int) $r['orderCount']; $r['totalSpent'] = round((float) $r['totalSpent']); }
        cc_json(['customers' => $rows]);
    }

    // Payments & Refunds
    if ($route === 'admin/payments') {
        $user = cc_require_roles(['SUPER_ADMIN']);
        if ($method === 'GET') {
            $pays = $pdo->query('SELECT p.*, o.orderNumber, u.name AS uName FROM `Payment` p INNER JOIN `Order` o ON o.id = p.orderId INNER JOIN `User` u ON u.id = o.userId ORDER BY p.createdAt DESC LIMIT 100')->fetchAll();
            $refs = $pdo->query('SELECT rf.*, o.orderNumber FROM `Refund` rf INNER JOIN `Order` o ON o.id = rf.orderId ORDER BY rf.createdAt DESC LIMIT 50')->fetchAll();
            foreach ($pays as &$p) { $p['amount'] = (float) $p['amount']; $p['order'] = ['orderNumber' => $p['orderNumber'], 'user' => ['name' => $p['uName']]]; }
            foreach ($refs as &$r) { $r['amount'] = (float) $r['amount']; $r['order'] = ['orderNumber' => $r['orderNumber']]; }
            cc_json(['payments' => $pays, 'refunds' => $refs]);
        }
        if ($method === 'POST') {
            $b = cc_body();
            $id = cc_id('rfn');
            $now = cc_now();
            $pdo->prepare("INSERT INTO `Refund` (`id`, `orderId`, `paymentId`, `amount`, `reason`, `status`, `providerRefundId`, `processedBy`, `createdAt`) VALUES (?, ?, ?, ?, ?, 'PROCESSED', ?, ?, ?)")
                ->execute([$id, $b['orderId'], $b['paymentId'] ?? null, (float) $b['amount'], $b['reason'] ?? 'Admin demo refund', 'demo_rfnd_' . time(), $user['email'], $now]);
            $pdo->prepare("UPDATE `Order` SET `status` = 'REFUNDED', `paymentStatus` = 'REFUNDED', `updatedAt` = ? WHERE `id` = ?")->execute([$now, $b['orderId']]);
            if (!empty($b['paymentId'])) $pdo->prepare("UPDATE `Payment` SET `status` = 'REFUNDED' WHERE `id` = ?")->execute([$b['paymentId']]);
            cc_audit($user, 'PROCESS_REFUND', 'REFUND', $id, ['amount' => $b['amount']]);
            cc_json(['refund' => ['id' => $id]], 201);
        }
        return true;
    }

    // Sales Reports (JSON + CSV)
    if ($route === 'admin/reports' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN']);
        if (($_GET['format'] ?? '') === 'csv') {
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="caption-cook-orders-report.csv"');
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Order Number', 'Date', 'Customer', 'Area', 'Type', 'Status', 'Payment', 'Subtotal', 'Discount', 'Delivery Fee', 'Tax', 'Grand Total']);
            $rs = $pdo->query('SELECT o.*, u.name AS uName FROM `Order` o INNER JOIN `User` u ON u.id = o.userId ORDER BY o.createdAt DESC')->fetchAll();
            foreach ($rs as $o) {
                fputcsv($out, [$o['orderNumber'], $o['createdAt'], $o['uName'], $o['deliveryAreaName'], $o['orderType'], $o['status'], $o['paymentMethod'] . '/' . $o['paymentStatus'], $o['subtotal'], $o['discountAmount'], $o['deliveryFee'], $o['taxAmount'], $o['grandTotal']]);
            }
            fclose($out);
            exit;
        }
        $sum = $pdo->query("SELECT COUNT(*) AS totalOrders, SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED') THEN 1 ELSE 0 END) AS validOrders, SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledOrders, SUM(CASE WHEN status = 'REFUNDED' THEN 1 ELSE 0 END) AS refundedOrders, ROUND(COALESCE(SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED') THEN grandTotal ELSE 0 END), 0)) AS grossRevenue, ROUND(COALESCE(SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED') THEN discountAmount ELSE 0 END), 0)) AS totalDiscounts FROM `Order`")->fetch();
        $validCnt = max(1, (int) $sum['validOrders']);
        $sum['avgOrderValue'] = round(((float) $sum['grossRevenue']) / $validCnt);
        $itemSales = $pdo->query("SELECT oi.itemName AS name, SUM(oi.quantity) AS qty, ROUND(SUM(oi.lineTotal)) AS revenue FROM `OrderItem` oi INNER JOIN `Order` o ON o.id = oi.orderId WHERE o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY oi.itemName ORDER BY revenue DESC LIMIT 12")->fetchAll();
        $catSales = $pdo->query("SELECT COALESCE(c.name, 'Other') AS category, SUM(oi.quantity) AS qty, ROUND(SUM(oi.lineTotal)) AS revenue FROM `OrderItem` oi INNER JOIN `Order` o ON o.id = oi.orderId LEFT JOIN `MenuItem` m ON m.id = oi.menuItemId LEFT JOIN `Category` c ON c.id = m.categoryId WHERE o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY category ORDER BY revenue DESC")->fetchAll();
        $payBreak = $pdo->query("SELECT `paymentMethod` AS method, COUNT(*) AS count, ROUND(SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED') THEN grandTotal ELSE 0 END)) AS amount FROM `Order` GROUP BY `paymentMethod`")->fetchAll();
        $partnerCosts = $pdo->query("SELECT dp.name AS partner, COUNT(*) AS trips, ROUND(SUM(db.quotedCost)) AS totalCost FROM `DeliveryBooking` db INNER JOIN `DeliveryPartner` dp ON dp.id = db.partnerId GROUP BY dp.name")->fetchAll();
        $peaks = $pdo->query("SELECT CONCAT(LPAD(HOUR(createdAt), 2, '0'), ':00') AS hour, COUNT(*) AS orders FROM `Order` GROUP BY HOUR(createdAt) ORDER BY HOUR(createdAt) ASC")->fetchAll();
        cc_json([
            'summary' => array_map('floatval', $sum),
            'itemSales' => array_map(function ($r) { $r['qty'] = (int) $r['qty']; $r['revenue'] = (float) $r['revenue']; return $r; }, $itemSales),
            'categorySales' => array_map(function ($r) { $r['qty'] = (int) $r['qty']; $r['revenue'] = (float) $r['revenue']; return $r; }, $catSales),
            'paymentBreakdown' => array_map(function ($r) { $r['count'] = (int) $r['count']; $r['amount'] = (float) $r['amount']; return $r; }, $payBreak),
            'partnerCosts' => array_map(function ($r) { $r['trips'] = (int) $r['trips']; $r['totalCost'] = (float) $r['totalCost']; return $r; }, $partnerCosts),
            'peakHours' => array_map(function ($r) { $r['orders'] = (int) $r['orders']; return $r; }, $peaks),
        ]);
    }

    // Notifications
    if ($route === 'admin/notifications') {
        cc_require_roles(['SUPER_ADMIN']);
        if ($method === 'GET') {
            $tpls = $pdo->query('SELECT * FROM `NotificationTemplate` ORDER BY `eventKey` ASC')->fetchAll();
            foreach ($tpls as &$t) $t['isEnabled'] = (bool) $t['isEnabled'];
            $logs = $pdo->query('SELECT * FROM `NotificationLog` ORDER BY `createdAt` DESC LIMIT 80')->fetchAll();
            cc_json(['templates' => $tpls, 'logs' => $logs]);
        }
        $b = cc_body();
        if ($method === 'PATCH' && !empty($b['id'])) {
            $pdo->prepare('UPDATE `NotificationTemplate` SET `isEnabled` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isEnabled'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        if ($method === 'POST') {
            cc_send_notif(null, $b['eventKey'] ?? 'ORDER_CONFIRMED', ['customerName' => 'Test Guest', 'orderNumber' => 'CC-TEST-01', 'total' => '₹499'], $b['recipient'] ?? '9000000004', ($b['channel'] ?? 'WHATSAPP') === 'SMS' ? 'SMS' : 'WHATSAPP');
            cc_json(['ok' => true, 'simulated' => true]);
        }
        return true;
    }

    // Staff & Roles
    if ($route === 'admin/staff') {
        cc_require_roles(['SUPER_ADMIN']);
        if ($method === 'GET') {
            $staff = $pdo->query("SELECT u.id, u.name, u.email, u.isActive, r.name AS rName, r.displayName AS rDisplay FROM `User` u INNER JOIN `Role` r ON r.id = u.roleId WHERE r.name != 'CUSTOMER' ORDER BY u.createdAt ASC")->fetchAll();
            foreach ($staff as &$s) { $s['isActive'] = (bool) $s['isActive']; $s['role'] = ['name' => $s['rName'], 'displayName' => $s['rDisplay']]; }
            $roles = $pdo->query('SELECT * FROM `Role` ORDER BY `name` ASC')->fetchAll();
            cc_json(['staff' => $staff, 'roles' => $roles]);
        }
        if ($method === 'PATCH') {
            $b = cc_body();
            $pdo->prepare('UPDATE `User` SET `isActive` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([cc_bool($b['isActive'] ?? true) ? 1 : 0, cc_now(), $b['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Reviews
    if ($route === 'admin/reviews') {
        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM `Review` ORDER BY `createdAt` DESC')->fetchAll();
            foreach ($rows as &$r) { $r['isApproved'] = (bool) $r['isApproved']; $r['isDemo'] = (bool) $r['isDemo']; $r['rating'] = (int) $r['rating']; }
            cc_json(['reviews' => $rows]);
        }
        cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        if ($method === 'PATCH' && !empty($b['id'])) {
            $pdo->prepare('UPDATE `Review` SET `isApproved` = ? WHERE `id` = ?')->execute([cc_bool($b['isApproved'] ?? true) ? 1 : 0, $b['id']]);
            cc_json(['ok' => true]);
        }
        if ($method === 'DELETE' && !empty($_GET['id'])) {
            $pdo->prepare('DELETE FROM `Review` WHERE `id` = ?')->execute([$_GET['id']]);
            cc_json(['ok' => true]);
        }
        return true;
    }

    // Settings
    if ($route === 'admin/settings') {
        if ($method === 'GET') {
            cc_json([
                'settings' => cc_settings(),
                'integrations' => [
                    'database' => 'MySQL (Hostinger PHP PDO)',
                    'paymentMode' => CC_PAYMENT_MODE,
                    'deliveryMode' => CC_DELIVERY_MODE,
                    'notificationMode' => CC_NOTIFICATION_MODE,
                    'printMode' => CC_PRINT_MODE,
                    'demoMode' => CC_DEMO_MODE,
                ],
            ]);
        }
        $user = cc_require_roles(['SUPER_ADMIN']);
        $b = cc_body();
        $group = $b['group'] ?? 'GENERAL';
        $entries = $b['settings'] ?? [];
        $stmt = $pdo->prepare('INSERT INTO `Setting` (`key`, `value`, `group`, `updatedAt`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), `group` = VALUES(`group`), `updatedAt` = VALUES(`updatedAt`)');
        foreach ($entries as $k => $v) {
            $val = is_bool($v) ? ($v ? 'true' : 'false') : (string) $v;
            $stmt->execute([(string) $k, $val, $group, cc_now()]);
        }
        cc_audit($user, 'UPDATE_SETTINGS', 'SETTING', null, ['keys' => array_keys($entries)]);
        cc_json(['settings' => cc_settings()]);
    }

    // Audit Logs
    if ($route === 'admin/audit-logs' && $method === 'GET') {
        cc_require_roles(['SUPER_ADMIN']);
        $rows = $pdo->query('SELECT * FROM `AuditLog` ORDER BY `createdAt` DESC LIMIT 150')->fetchAll();
        cc_json(['logs' => $rows]);
    }

    return false;
}

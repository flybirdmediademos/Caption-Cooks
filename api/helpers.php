<?php
require_once __DIR__ . '/db.php';

function cc_estimate_distance(float $lat1, float $lng1, ?float $lat2, ?float $lng2): float {
    if ($lat2 === null || $lng2 === null) return 3.5;
    $R = 6371;
    $dLat = deg2rad($lat2 - $lat1);
    $dLng = deg2rad($lng2 - $lng1);
    $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
    $d = $R * 2 * atan2(sqrt($a), sqrt(1 - $a));
    return max(0.8, round($d * 1.25, 2));
}

function cc_check_delivery(?string $pincode, ?string $area = null, float $subtotal = 0): array {
    $settings = cc_settings();
    if ($settings['deliveryPaused']) {
        return [
            'serviceable' => false,
            'reason' => $settings['deliveryPauseMessage'] ?: 'Delivery is temporarily paused.',
            'minOrderValue' => (float) $settings['defaultMinOrderValue'],
            'deliveryFee' => 0,
            'freeDeliveryThreshold' => 599,
            'estimatedMins' => 0,
            'distanceKm' => 0,
        ];
    }
    $areas = cc_db()->query('SELECT * FROM `DeliveryArea` WHERE `isActive` = 1')->fetchAll();
    $pin = trim((string) $pincode);
    $areaQ = strtolower(trim((string) $area));
    $matched = null;
    foreach ($areas as $a) {
        $pins = json_decode($a['pincodesJson'] ?? '[]', true) ?: [];
        if ($pin && in_array($pin, $pins, true)) {
            $matched = $a;
            break;
        }
    }
    if (!$matched && $areaQ) {
        foreach ($areas as $a) {
            if (strpos(strtolower($a['name']), $areaQ) !== false || strpos($areaQ, strtolower($a['name'])) !== false) {
                $matched = $a;
                break;
            }
        }
    }
    if (!$matched) {
        return [
            'serviceable' => false,
            'reason' => $pin
                ? "Sorry, we do not deliver to pincode {$pin} yet. Supported demo zones: Warangal, Hanamkonda & Kazipet (506001–506009)."
                : 'Please enter a valid Warangal / Hanamkonda / Kazipet pincode.',
            'minOrderValue' => (float) $settings['defaultMinOrderValue'],
            'deliveryFee' => 0,
            'freeDeliveryThreshold' => 599,
            'estimatedMins' => 0,
            'distanceKm' => 0,
        ];
    }
    if ((bool) $matched['isPaused']) {
        return [
            'serviceable' => false,
            'reason' => $matched['pauseReason'] ?: "Delivery to {$matched['name']} is temporarily paused.",
            'areaId' => $matched['id'],
            'areaName' => $matched['name'],
            'minOrderValue' => (float) $matched['minOrderValue'],
            'deliveryFee' => 0,
            'freeDeliveryThreshold' => (float) $matched['freeDeliveryThreshold'],
            'estimatedMins' => (int) $matched['estimatedMins'],
            'distanceKm' => 0,
        ];
    }
    $dist = cc_estimate_distance(17.9784, 79.5941, $matched['latitude'] !== null ? (float) $matched['latitude'] : null, $matched['longitude'] !== null ? (float) $matched['longitude'] : null);
    $free = $subtotal >= (float) $matched['freeDeliveryThreshold'] && (float) $matched['freeDeliveryThreshold'] > 0;
    $fee = $free ? 0 : round((float) $matched['baseDeliveryFee'] + max(0, $dist - 2) * (float) $matched['perKmFee']);
    return [
        'serviceable' => true,
        'areaId' => $matched['id'],
        'areaName' => $matched['name'],
        'city' => $matched['city'],
        'minOrderValue' => (float) $matched['minOrderValue'],
        'deliveryFee' => (float) $fee,
        'freeDeliveryThreshold' => (float) $matched['freeDeliveryThreshold'],
        'estimatedMins' => (int) $matched['estimatedMins'],
        'distanceKm' => $dist,
    ];
}

function cc_calc_pricing(array $items, string $orderType, ?string $couponCode, ?string $userId, ?string $pincode, ?string $area): array {
    $pdo = cc_db();
    $settings = cc_settings();
    $errors = [];
    if (empty($items)) $errors[] = 'Your cart is empty.';

    $lines = [];
    $maxPrep = 15;
    foreach ($items as $in) {
        $qty = (int) floor((float) ($in['quantity'] ?? 0));
        if ($qty < 1 || $qty > 50) {
            $errors[] = 'Invalid item quantity.';
            continue;
        }
        $st = $pdo->prepare('SELECT * FROM `MenuItem` WHERE `id` = ? LIMIT 1');
        $st->execute([$in['menuItemId'] ?? '']);
        $dbItem = $st->fetch();
        if (!$dbItem) {
            $errors[] = 'One or more items no longer exist.';
            continue;
        }
        if (!(bool) $dbItem['isAvailable']) {
            $errors[] = '"' . $dbItem['name'] . '" is currently unavailable.';
            continue;
        }
        if ($dbItem['stockCount'] !== null && (int) $dbItem['stockCount'] < $qty) {
            $errors[] = 'Only ' . $dbItem['stockCount'] . ' left of "' . $dbItem['name'] . '".';
            continue;
        }
        $unitPrice = $dbItem['discountedPrice'] !== null ? (float) $dbItem['discountedPrice'] : (float) $dbItem['regularPrice'];
        $varId = null;
        $varName = null;
        if (!empty($in['variationId'])) {
            $vs = $pdo->prepare('SELECT * FROM `FoodVariation` WHERE `id` = ? AND `menuItemId` = ? LIMIT 1');
            $vs->execute([$in['variationId'], $dbItem['id']]);
            $v = $vs->fetch();
            if ($v && (bool) $v['isAvailable']) {
                $varId = $v['id'];
                $varName = $v['name'];
                $unitPrice = $v['discountedPrice'] !== null ? (float) $v['discountedPrice'] : (float) $v['price'];
            }
        }
        $addons = [];
        $addonsTotal = 0.0;
        if (!empty($in['addonIds']) && is_array($in['addonIds'])) {
            $ph = implode(',', array_fill(0, count($in['addonIds']), '?'));
            $as = $pdo->prepare("SELECT a.id, a.name, a.price FROM `MenuItemAddon` mia INNER JOIN `Addon` a ON a.id = mia.addonId WHERE mia.menuItemId = ? AND a.id IN ($ph) AND a.isAvailable = 1");
            $as->execute(array_merge([$dbItem['id']], $in['addonIds']));
            foreach ($as->fetchAll() as $a) {
                $addons[] = ['id' => $a['id'], 'name' => $a['name'], 'price' => (float) $a['price']];
                $addonsTotal += (float) $a['price'];
            }
        }
        $lineTotal = round(($unitPrice + $addonsTotal) * $qty, 2);
        if ((int) $dbItem['prepTimeMinutes'] > $maxPrep) $maxPrep = (int) $dbItem['prepTimeMinutes'];
        $lines[] = [
            'menuItemId' => $dbItem['id'],
            'itemName' => $dbItem['name'],
            'categoryId' => $dbItem['categoryId'],
            'isVeg' => (bool) $dbItem['isVeg'],
            'variationId' => $varId,
            'variationName' => $varName,
            'unitPrice' => $unitPrice,
            'quantity' => $qty,
            'addons' => $addons,
            'addonsTotal' => $addonsTotal,
            'spiceLevel' => $in['spiceLevel'] ?? null,
            'instructions' => isset($in['instructions']) ? substr(trim((string) $in['instructions']), 0, 300) : null,
            'lineTotal' => $lineTotal,
        ];
    }

    $subtotal = round(array_reduce($lines, function ($s, $l) { return $s + $l['lineTotal']; }, 0.0), 2);
    $deliveryCheck = null;
    $deliveryFee = 0.0;
    if ($orderType === 'DELIVERY') {
        if ($pincode || $area) {
            $deliveryCheck = cc_check_delivery($pincode, $area, $subtotal);
            if (!$deliveryCheck['serviceable']) {
                $errors[] = $deliveryCheck['reason'];
            } else {
                $deliveryFee = (float) $deliveryCheck['deliveryFee'];
                if ($subtotal > 0 && $subtotal < $deliveryCheck['minOrderValue']) {
                    $errors[] = "Minimum order value for {$deliveryCheck['areaName']} is ₹{$deliveryCheck['minOrderValue']}.";
                }
            }
        } elseif ($subtotal > 0 && $subtotal < (float) $settings['defaultMinOrderValue']) {
            $errors[] = "Minimum order value is ₹{$settings['defaultMinOrderValue']}.";
        }
    }

    $couponRes = null;
    $couponError = null;
    $discountAmount = 0.0;
    if ($couponCode && trim($couponCode) !== '') {
        $code = strtoupper(trim($couponCode));
        $cs = $pdo->prepare('SELECT * FROM `Coupon` WHERE `code` = ? LIMIT 1');
        $cs->execute([$code]);
        $coupon = $cs->fetch();
        $now = cc_now();
        if (!$coupon || !(bool) $coupon['isActive']) {
            $couponError = "Coupon \"{$code}\" is invalid or inactive.";
        } elseif ($coupon['validUntil'] && $coupon['validUntil'] < $now) {
            $couponError = "Coupon \"{$code}\" has expired.";
        } elseif ($coupon['usageLimitTotal'] !== null && (int) $coupon['usedCount'] >= (int) $coupon['usageLimitTotal']) {
            $couponError = "Coupon \"{$code}\" has reached its usage limit.";
        } elseif ($subtotal < (float) $coupon['minOrderValue']) {
            $more = ceil((float) $coupon['minOrderValue'] - $subtotal);
            $couponError = "Add ₹{$more} more to use \"{$code}\".";
        } else {
            $eligible = true;
            if ($userId && (bool) $coupon['firstOrderOnly']) {
                $po = $pdo->prepare("SELECT COUNT(*) FROM `Order` WHERE `userId` = ? AND `status` NOT IN ('CANCELLED', 'REFUNDED')");
                $po->execute([$userId]);
                if ((int) $po->fetchColumn() > 0) {
                    $couponError = "Coupon \"{$code}\" is valid only on your first order.";
                    $eligible = false;
                }
            }
            if ($eligible && $userId) {
                $uu = $pdo->prepare('SELECT COUNT(*) FROM `CouponUsage` WHERE `couponId` = ? AND `userId` = ?');
                $uu->execute([$coupon['id'], $userId]);
                if ((int) $uu->fetchColumn() >= (int) $coupon['usageLimitPerUser']) {
                    $couponError = "You have already used coupon \"{$code}\".";
                    $eligible = false;
                }
            }
            $eligibleBase = $subtotal;
            if ($eligible && $coupon['categoryId']) {
                $eligibleBase = array_reduce($lines, function ($s, $l) use ($coupon) {
                    return $l['categoryId'] === $coupon['categoryId'] ? $s + $l['lineTotal'] : $s;
                }, 0.0);
                if ($eligibleBase <= 0) {
                    $couponError = "Coupon \"{$code}\" applies to a category not in your cart.";
                    $eligible = false;
                }
            }
            if ($eligible) {
                if ($coupon['discountType'] === 'FLAT') {
                    $discountAmount = min((float) $coupon['discountValue'], $eligibleBase);
                } elseif ($coupon['discountType'] === 'PERCENT') {
                    $discountAmount = ($eligibleBase * (float) $coupon['discountValue']) / 100.0;
                    if ($coupon['maxDiscount'] !== null) $discountAmount = min($discountAmount, (float) $coupon['maxDiscount']);
                } elseif ($coupon['discountType'] === 'FREE_DELIVERY') {
                    $discountAmount = $deliveryFee;
                    $deliveryFee = 0.0;
                } elseif ($coupon['discountType'] === 'BOGO') {
                    $units = [];
                    foreach ($lines as $l) {
                        for ($i = 0; $i < $l['quantity']; $i++) $units[] = $l['unitPrice'];
                    }
                    if (count($units) >= 2) {
                        sort($units);
                        $discountAmount = $units[0];
                    } else {
                        $couponError = "Add at least 2 items to unlock BOGO coupon \"{$code}\".";
                    }
                }
                if (!$couponError) {
                    $discountAmount = round($discountAmount, 2);
                    if ($coupon['discountType'] !== 'FREE_DELIVERY') $discountAmount = min($discountAmount, $subtotal);
                    $couponRes = [
                        'id' => $coupon['id'],
                        'code' => $coupon['code'],
                        'title' => $coupon['title'],
                        'discountType' => $coupon['discountType'],
                        'discountAmount' => $discountAmount,
                    ];
                }
            }
        }
    }

    $packagingFee = ($orderType === 'DELIVERY' && $subtotal > 0) ? (float) $settings['packagingFee'] : 0.0;
    $effDiscount = ($couponRes && $couponRes['discountType'] === 'FREE_DELIVERY') ? 0.0 : $discountAmount;
    $taxPct = (float) $settings['gstPct'];
    $taxAmount = round((max(0, $subtotal - $effDiscount + $packagingFee) * $taxPct) / 100.0, 2);
    $grandTotal = round(max(0, $subtotal - $effDiscount + $deliveryFee + $packagingFee + $taxAmount), 2);
    $prepMins = $maxPrep + min(15, count($lines) * 2);
    $delMins = $orderType === 'DELIVERY' ? (($deliveryCheck['estimatedMins'] ?? 35) + max(0, $prepMins - 20)) : $prepMins;

    return [
        'items' => $lines,
        'subtotal' => $subtotal,
        'discountAmount' => $discountAmount,
        'coupon' => $couponRes,
        'couponError' => $couponError,
        'deliveryFee' => $deliveryFee,
        'packagingFee' => $packagingFee,
        'taxPct' => $taxPct,
        'taxAmount' => $taxAmount,
        'grandTotal' => $grandTotal,
        'estimatedPrepMins' => $prepMins,
        'estimatedDeliveryMins' => $delMins,
        'deliveryCheck' => $deliveryCheck,
        'errors' => $errors,
    ];
}

function cc_send_notif(?string $orderId, string $eventKey, array $extraVars = [], ?string $directRecipient = null, ?string $directChannel = null): void {
    $pdo = cc_db();
    $isSim = CC_NOTIFICATION_MODE !== 'live';
    if ($directRecipient && $directChannel) {
        $st = $pdo->prepare('SELECT * FROM `NotificationTemplate` WHERE `eventKey` = ? AND `channel` = ? LIMIT 1');
        $st->execute([$eventKey, $directChannel]);
        $tpl = $st->fetch();
        $body = ($tpl && (bool) $tpl['isEnabled']) ? $tpl['body'] : "Caption Cook update ({$eventKey})";
        foreach ($extraVars as $k => $v) $body = str_replace('{{' . $k . '}}', (string) $v, $body);
        $pdo->prepare('INSERT INTO `NotificationLog` (`id`, `orderId`, `channel`, `eventKey`, `recipient`, `messageBody`, `status`, `isSimulated`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([cc_id('ntf'), $orderId, $directChannel, $eventKey, $directRecipient, $body, $isSim ? 'SIMULATED_SENT' : 'SENT', $isSim ? 1 : 0, cc_now()]);
        return;
    }
    if (!$orderId) return;
    $os = $pdo->prepare('SELECT o.orderNumber, o.grandTotal, o.estimatedDeliveryMins, u.name, u.phone, u.email FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.id = ? LIMIT 1');
    $os->execute([$orderId]);
    $o = $os->fetch();
    if (!$o) return;
    $vars = array_merge([
        'customerName' => $o['name'],
        'orderNumber' => $o['orderNumber'],
        'total' => '₹' . $o['grandTotal'],
        'eta' => $o['estimatedDeliveryMins'] . ' mins',
    ], $extraVars);
    $recipient = $o['phone'] ?: $o['email'];
    $ts = $pdo->prepare('SELECT * FROM `NotificationTemplate` WHERE `eventKey` = ? AND `isEnabled` = 1');
    $ts->execute([$eventKey]);
    foreach ($ts->fetchAll() as $tpl) {
        $body = $tpl['body'];
        foreach ($vars as $k => $v) $body = str_replace('{{' . $k . '}}', (string) $v, $body);
        $pdo->prepare('INSERT INTO `NotificationLog` (`id`, `orderId`, `channel`, `eventKey`, `recipient`, `messageBody`, `status`, `isSimulated`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([cc_id('ntf'), $orderId, $tpl['channel'], $eventKey, $recipient, $body, $isSim ? 'SIMULATED_SENT' : 'SENT', $isSim ? 1 : 0, cc_now()]);
    }
}

function cc_create_kot(string $orderId, bool $isReprint = false, string $triggeredBy = 'SYSTEM_AUTO', string $paperWidth = '80mm', bool $simFail = false): array {
    $pdo = cc_db();
    $os = $pdo->prepare('SELECT o.*, u.name AS customerName FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.id = ? LIMIT 1');
    $os->execute([$orderId]);
    $o = $os->fetch();
    if (!$o) throw new Exception('Order not found');
    $dupHash = $isReprint ? null : hash('sha256', $o['id'] . ':AUTO');
    if ($dupHash) {
        $ex = $pdo->prepare('SELECT * FROM `PrintJob` WHERE `duplicateHash` = ? LIMIT 1');
        $ex->execute([$dupHash]);
        $found = $ex->fetch();
        if ($found) return ['printJob' => $found, 'duplicatePrevented' => true];
    }
    $its = $pdo->prepare('SELECT * FROM `OrderItem` WHERE `orderId` = ?');
    $its->execute([$orderId]);
    $items = $its->fetchAll();

    $w = $paperWidth === '58mm' ? 32 : 42;
    $line = str_repeat('-', $w);
    $dbl = str_repeat('=', $w);
    $cnt = (int) $pdo->query('SELECT COUNT(*) FROM `PrintJob`')->fetchColumn();
    $kotNo = 'KOT-' . str_pad((string) (1001 + $cnt), 4, '0', STR_PAD_LEFT) . ($isReprint ? '-R' : '');

    $lines = [
        $dbl,
        str_pad('CAPTION COOK', $w, ' ', STR_PAD_BOTH),
        str_pad('Good Food. Great Mood.', $w, ' ', STR_PAD_BOTH),
        str_pad($isReprint ? '*** REPRINT KOT ***' : '*** KITCHEN ORDER TICKET ***', $w, ' ', STR_PAD_BOTH),
        $dbl,
        "KOT No  : {$kotNo}",
        "Order   : {$o['orderNumber']}",
        "Type    : {$o['orderType']}",
        "Time    : " . date('d M Y, h:i A'),
        "Guest   : {$o['customerName']}",
        $line,
    ];
    $totalQty = 0;
    foreach ($items as $it) {
        $totalQty += (int) $it['quantity'];
        $varTxt = $it['variationName'] ? " ({$it['variationName']})" : '';
        $lines[] = str_pad($it['quantity'] . 'x', 5) . $it['itemName'] . $varTxt;
        if ($it['spiceLevel']) $lines[] = "     Spice: {$it['spiceLevel']}";
        $ad = json_decode($it['addonsJson'] ?? '[]', true) ?: [];
        if ($ad) $lines[] = '     + ' . implode(', ', array_column($ad, 'name'));
        if ($it['instructions']) $lines[] = "     NOTE: {$it['instructions']}";
    }
    if ($o['customerNote']) {
        $lines[] = $line;
        $lines[] = "ORDER NOTE: {$o['customerNote']}";
    }
    $lines[] = $dbl;
    $lines[] = str_pad("Total Qty: {$totalQty}", $w, ' ', STR_PAD_BOTH);
    $lines[] = str_pad('[SIMULATED ESC/POS PREVIEW]', $w, ' ', STR_PAD_BOTH);
    $lines[] = $dbl;
    $payload = implode("\n", $lines);

    $id = cc_id('kot');
    $now = cc_now();
    $status = $simFail ? 'FAILED' : ($isReprint ? 'REPRINTED' : 'PRINTED');
    $err = $simFail ? 'Simulated printer offline — retry when thermal bridge reconnects.' : null;
    $pdo->prepare('INSERT INTO `PrintJob` (`id`, `orderId`, `kotNumber`, `paperWidth`, `printerTarget`, `status`, `isSimulated`, `attempts`, `errorMessage`, `payloadText`, `duplicateHash`, `printedBy`, `printedAt`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$id, $orderId, $kotNo, $paperWidth, 'SIMULATED_KITCHEN_1', $status, $err, $payload, $dupHash, $triggeredBy, $simFail ? null : $now, $now, $now]);
    $pj = $pdo->prepare('SELECT * FROM `PrintJob` WHERE `id` = ?');
    $pj->execute([$id]);
    return ['printJob' => $pj->fetch(), 'duplicatePrevented' => false];
}

function cc_hydrate_orders(array $orders, bool $full = true): array {
    if (!$orders) return [];
    $pdo = cc_db();
    $ids = array_column($orders, 'id');
    $ph = implode(',', array_fill(0, count($ids), '?'));

    $itemsSt = $pdo->prepare("SELECT * FROM `OrderItem` WHERE `orderId` IN ($ph)");
    $itemsSt->execute($ids);
    $itemsMap = [];
    foreach ($itemsSt->fetchAll() as $it) {
        $it['isVeg'] = (bool) $it['isVeg'];
        $it['unitPrice'] = (float) $it['unitPrice'];
        $it['addonsTotal'] = (float) $it['addonsTotal'];
        $it['lineTotal'] = (float) $it['lineTotal'];
        $it['quantity'] = (int) $it['quantity'];
        $itemsMap[$it['orderId']][] = $it;
    }

    $histMap = [];
    $bookMap = [];
    $printMap = [];
    if ($full) {
        $hs = $pdo->prepare("SELECT * FROM `OrderStatusHistory` WHERE `orderId` IN ($ph) ORDER BY `createdAt` ASC");
        $hs->execute($ids);
        foreach ($hs->fetchAll() as $h) $histMap[$h['orderId']][] = $h;

        $bs = $pdo->prepare("SELECT db.*, dp.name AS partnerName, dp.isSimulated AS partnerSim FROM `DeliveryBooking` db INNER JOIN `DeliveryPartner` dp ON dp.id = db.partnerId WHERE db.orderId IN ($ph)");
        $bs->execute($ids);
        foreach ($bs->fetchAll() as $b) {
            $b['quotedCost'] = (float) $b['quotedCost'];
            $b['progressPct'] = (int) $b['progressPct'];
            $b['isSimulated'] = (bool) $b['isSimulated'];
            $b['partner'] = ['name' => $b['partnerName'], 'isSimulated' => (bool) $b['partnerSim']];
            $bookMap[$b['orderId']] = $b;
        }

        $ps = $pdo->prepare("SELECT * FROM `PrintJob` WHERE `orderId` IN ($ph) ORDER BY `createdAt` DESC");
        $ps->execute($ids);
        foreach ($ps->fetchAll() as $p) $printMap[$p['orderId']][] = $p;
    }

    $out = [];
    foreach ($orders as $o) {
        $o['subtotal'] = (float) $o['subtotal'];
        $o['discountAmount'] = (float) $o['discountAmount'];
        $o['deliveryFee'] = (float) $o['deliveryFee'];
        $o['packagingFee'] = (float) $o['packagingFee'];
        $o['taxAmount'] = (float) $o['taxAmount'];
        $o['grandTotal'] = (float) $o['grandTotal'];
        $o['estimatedPrepMins'] = (int) $o['estimatedPrepMins'];
        $o['estimatedDeliveryMins'] = (int) $o['estimatedDeliveryMins'];
        if (isset($o['userName'])) {
            $o['user'] = ['id' => $o['userId'], 'name' => $o['userName'], 'email' => $o['userEmail'] ?? '', 'phone' => $o['userPhone'] ?? ''];
        }
        $o['items'] = $itemsMap[$o['id']] ?? [];
        if ($full) {
            $o['statusHistory'] = $histMap[$o['id']] ?? [];
            $o['deliveryBooking'] = $bookMap[$o['id']] ?? null;
            $o['printJobs'] = $printMap[$o['id']] ?? [];
        }
        $out[] = $o;
    }
    return $out;
}

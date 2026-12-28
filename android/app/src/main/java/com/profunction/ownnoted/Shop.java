package com.profunction.ownnoted;

import android.app.Activity;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/** Prices, paying and earlier purchases, all through Google Play. Connects only when the plan page needs it. */
class Shop {
    private static final String MONTHLY = "plus_monthly";
    private static final String[] ONCE = { "plus_lifetime_early", "plus_lifetime" };
    private final Activity app;
    private final Map<String, ProductDetails> products = new HashMap<>();
    private final List<Runnable> waiting = new ArrayList<>();
    private BillingClient client;
    private Listener.Result buying;
    private boolean connecting;

    Shop(Activity app) { this.app = app; }

    private void connected(Runnable action, Consumer<String> failed) {
        if (client == null) {
            client = BillingClient.newBuilder(app)
                    .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                    .enableAutoServiceReconnection()
                    .setListener((result, purchases) -> app.runOnUiThread(() -> bought(result, purchases)))
                    .build();
        }
        if (client.isReady()) {
            action.run();
            return;
        }
        waiting.add(() -> { if (client != null && client.isReady()) action.run(); else failed.accept("store"); });
        if (connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) { app.runOnUiThread(Shop.this::flush); }
            @Override public void onBillingServiceDisconnected() { app.runOnUiThread(Shop.this::flush); }
        });
    }

    private void flush() {
        connecting = false;
        List<Runnable> now = new ArrayList<>(waiting);
        waiting.clear();
        for (Runnable action : now) action.run();
    }

    private static boolean ok(BillingResult result) { return result.getResponseCode() == BillingClient.BillingResponseCode.OK; }

    /** The price of each product in the money of the buyer. */
    void prices(Listener.Result answer) {
        connected(() -> ask(BillingClient.ProductType.SUBS, new String[] { MONTHLY }, () ->
                ask(BillingClient.ProductType.INAPP, ONCE, () -> {
                    JSONObject list = new JSONObject();
                    try {
                        for (ProductDetails product : products.values()) list.put(product.getProductId(), price(product));
                    } catch (JSONException impossible) {
                        throw new IllegalStateException(impossible);
                    }
                    answer.end(list.length() > 0, list.length() > 0 ? list.toString() : "products");
                })), reason -> answer.end(false, reason));
    }

    private void ask(String type, String[] names, Runnable next) {
        List<QueryProductDetailsParams.Product> wanted = new ArrayList<>();
        for (String name : names) wanted.add(QueryProductDetailsParams.Product.newBuilder().setProductId(name).setProductType(type).build());
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(wanted).build(), (result, found) -> app.runOnUiThread(() -> {
            if (ok(result)) for (ProductDetails product : found.getProductDetailsList()) products.put(product.getProductId(), product);
            next.run();
        }));
    }

    private static ProductDetails.SubscriptionOfferDetails offer(ProductDetails product) {
        List<ProductDetails.SubscriptionOfferDetails> offers = product.getSubscriptionOfferDetails();
        return offers == null || offers.isEmpty() ? null : offers.get(0);
    }

    private static String price(ProductDetails product) {
        ProductDetails.SubscriptionOfferDetails monthly = offer(product);
        if (monthly != null) {
            List<ProductDetails.PricingPhase> phases = monthly.getPricingPhases().getPricingPhaseList();
            return phases.get(phases.size() - 1).getFormattedPrice();
        }
        ProductDetails.OneTimePurchaseOfferDetails once = product.getOneTimePurchaseOfferDetails();
        return once == null ? "" : once.getFormattedPrice();
    }

    /** Opens Google's own payment sheet. The account id lets Google tie the payment to the right person. */
    void buy(String name, String account, Listener.Result answer) {
        connected(() -> {
            ProductDetails product = products.get(name);
            if (product == null || buying != null) {
                answer.end(false, "products");
                return;
            }
            BillingFlowParams.ProductDetailsParams.Builder line = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product);
            ProductDetails.SubscriptionOfferDetails monthly = offer(product);
            if (monthly != null) line.setOfferToken(monthly.getOfferToken());
            buying = answer;
            BillingResult opened = client.launchBillingFlow(app, BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(List.of(line.build())).setObfuscatedAccountId(account).build());
            if (!ok(opened)) bought(opened, null);
        }, reason -> answer.end(false, reason));
    }

    private void bought(BillingResult result, List<Purchase> purchases) {
        Listener.Result answer = buying;
        buying = null;
        if (answer == null) return;
        int code = result.getResponseCode();
        if (ok(result) && purchases != null) answer.end(true, list(purchases).toString());
        else answer.end(false, code == BillingClient.BillingResponseCode.USER_CANCELED ? "cancelled"
                : code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ? "owned" : "store");
    }

    /** What this Google account already paid for. */
    void owned(Listener.Result answer) {
        connected(() -> owned(BillingClient.ProductType.SUBS, new ArrayList<>(), first ->
                owned(BillingClient.ProductType.INAPP, first, all -> answer.end(true, list(all).toString()), answer), answer),
                reason -> answer.end(false, reason));
    }

    private void owned(String type, List<Purchase> found, Consumer<List<Purchase>> next, Listener.Result answer) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build(), (result, more) -> app.runOnUiThread(() -> {
            if (!ok(result)) {
                answer.end(false, "store");
                return;
            }
            found.addAll(more);
            next.accept(found);
        }));
    }

    private static JSONArray list(List<Purchase> purchases) {
        JSONArray list = new JSONArray();
        try {
            for (Purchase purchase : purchases) {
                for (String product : purchase.getProducts()) {
                    list.put(new JSONObject().put("product", product).put("token", purchase.getPurchaseToken())
                            .put("pending", purchase.getPurchaseState() == Purchase.PurchaseState.PENDING));
                }
            }
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        return list;
    }

    void close() {
        if (client != null) client.endConnection();
        client = null;
    }
}

using System.ComponentModel;
using ModelContextProtocol;
using ModelContextProtocol.Server;

namespace McpPoc.Server;

public record SearchResult(Product[] Products);

public record StockReport(int Threshold, int TotalProducts, int LowStockCount, Product[] LowStock);

/// <summary>
/// Tools are actions a client (or an AI model) can call. The names, descriptions and parameter types
/// below are published to clients as JSON Schema. The constructor argument comes from DI.
/// </summary>
[McpServerToolType]
public class InventoryTools(ProductCatalog catalog)
{
    [McpServerTool(Name = "search_products", Title = "Search products", ReadOnly = true, UseStructuredContent = true)]
    [Description("Finds products by text and returns their price and stock.")]
    public async Task<SearchResult> SearchProducts(
        [Description("Text to look for, such as 'phone'")] string query,
        [Description("How many products to return, 1 to 50")] int limit = 5,
        CancellationToken ct = default)
    {
        if (limit is < 1 or > 50) throw new McpException("limit must be between 1 and 50.");
        return new SearchResult(await catalog.SearchAsync(query, limit, ct));
    }

    [McpServerTool(Name = "stock_report", Title = "Stock report", ReadOnly = true, UseStructuredContent = true)]
    [Description("Checks the whole catalogue and lists products at or below a stock threshold, lowest first.")]
    public async Task<StockReport> GetStockReport(
        [Description("Stock level that counts as low")] int threshold = 5,
        CancellationToken ct = default)
    {
        if (threshold < 0) throw new McpException("threshold cannot be negative.");
        var products = await catalog.AllAsync(ct);
        var low = products.Where(p => p.Stock <= threshold).OrderBy(p => p.Stock).ThenBy(p => p.Title).ToArray();
        return new StockReport(threshold, products.Length, low.Length, low);
    }

    [McpServerTool(Name = "create_restock_request", Title = "Create restock request",
        ReadOnly = false, Destructive = false, Idempotent = false, UseStructuredContent = true)]
    [Description("Records a request to restock a product.")]
    public async Task<RestockRequest> CreateRestockRequest(
        RestockStore store,
        [Description("Product id, from search_products or stock_report")] int productId,
        [Description("Units to order, 1 to 1000")] int quantity,
        [Description("Optional note for the buyer")] string? note = null,
        CancellationToken ct = default)
    {
        if (quantity is < 1 or > 1000) throw new McpException("quantity must be between 1 and 1000.");
        var product = await catalog.FindAsync(productId, ct)
            ?? throw new McpException($"Product {productId} does not exist.");
        return store.Add(product, quantity, note);
    }
}

using System.Net;
using ModelContextProtocol;

namespace McpPoc.Server;

public record Product(int Id, string Title, string Category, decimal Price, int Stock);

/// <summary>Reads the same DummyJSON products that the React app shows.</summary>
public class ProductCatalog(HttpClient http)
{
    private const string Fields = "select=title,category,price,stock";

    private record ProductPage(Product[] Products, int Total);

    public async Task<Product[]> SearchAsync(string query, int limit, CancellationToken ct) =>
        (await GetAsync<ProductPage>($"products/search?q={Uri.EscapeDataString(query)}&limit={limit}&{Fields}", ct))?.Products ?? [];

    /// <summary>DummyJSON returns every product when limit is 0.</summary>
    public async Task<Product[]> AllAsync(CancellationToken ct) =>
        (await GetAsync<ProductPage>($"products?limit=0&{Fields}", ct))?.Products ?? [];

    /// <summary>Returns null when the product does not exist.</summary>
    public Task<Product?> FindAsync(int id, CancellationToken ct) => GetAsync<Product>($"products/{id}?{Fields}", ct);

    private async Task<T?> GetAsync<T>(string url, CancellationToken ct) where T : class
    {
        try
        {
            using var response = await http.GetAsync(url, ct);
            if (response.StatusCode == HttpStatusCode.NotFound) return null;
            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<T>(ct);
        }
        catch (Exception e) when (e is HttpRequestException || (e is OperationCanceledException && !ct.IsCancellationRequested))
        {
            // Only McpException messages reach the client; anything else becomes a generic error.
            throw new McpException("The product API is unavailable. Try again shortly.", e);
        }
    }
}

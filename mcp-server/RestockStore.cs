namespace McpPoc.Server;

public record RestockRequest(int Id, int ProductId, string Title, int Quantity, string? Note, DateTimeOffset CreatedAt);

/// <summary>In memory on purpose: requests disappear when the server restarts.</summary>
public class RestockStore
{
    private readonly Lock _lock = new();
    private readonly List<RestockRequest> _requests = [];

    public RestockRequest Add(Product product, int quantity, string? note)
    {
        lock (_lock)
        {
            var request = new RestockRequest(_requests.Count + 1, product.Id, product.Title, quantity, note, DateTimeOffset.UtcNow);
            _requests.Add(request);
            return request;
        }
    }

    public RestockRequest[] All()
    {
        lock (_lock) return [.. _requests];
    }
}

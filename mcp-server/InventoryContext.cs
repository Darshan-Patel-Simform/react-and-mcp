using System.ComponentModel;
using System.Text.Json;
using Microsoft.Extensions.AI;
using ModelContextProtocol.Server;

namespace McpPoc.Server;

/// <summary>Resources are data a client can read by URI, without calling an action.</summary>
[McpServerResourceType]
public class InventoryResources(RestockStore store)
{
    [McpServerResource(UriTemplate = "restock://requests", Name = "Restock requests", MimeType = "application/json")]
    [Description("Every restock request created since the server started.")]
    public string RestockRequests() => JsonSerializer.Serialize(store.All(), JsonSerializerOptions.Web);
}

/// <summary>Prompts are reusable instructions that an AI client can offer to its user.</summary>
[McpServerPromptType]
public class InventoryPrompts
{
    [McpServerPrompt(Name = "restock_plan", Title = "Plan a restock")]
    [Description("Asks the model to review low stock and propose restock requests.")]
    public static ChatMessage RestockPlan([Description("Stock level that counts as low")] string threshold = "5") =>
        new(ChatRole.User,
            $"Call stock_report with threshold {threshold}. Propose a restock quantity for each product with a short reason, " +
            "then wait for my approval before calling create_restock_request.");
}

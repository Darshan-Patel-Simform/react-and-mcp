using McpPoc.Server;
using ModelContextProtocol.AspNetCore;

const string BrowserClient = "McpBrowserClient";

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<RestockStore>();
builder.Services.AddHttpClient<ProductCatalog>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["ProductApi:BaseUrl"] ?? "https://dummyjson.com/");
    client.Timeout = TimeSpan.FromSeconds(15);
});

builder.Services.AddMcpServer()
    // Stateless: every request stands alone, so there are no sessions to track.
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless)
    .WithTools<InventoryTools>()
    .WithResources<InventoryResources>()
    .WithPrompts<InventoryPrompts>();

var allowedOrigins = builder.Configuration.GetSection("Mcp:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddPolicy(BrowserClient, policy => policy
    .WithOrigins(allowedOrigins)
    .WithMethods("POST")
    // The Mcp-* headers are sent by the client SDK; without them the browser preflight fails.
    .WithHeaders("Content-Type", "MCP-Protocol-Version", "Mcp-Method", "Mcp-Name")));

var app = builder.Build();

app.UseCors();
app.MapMcp("/mcp").RequireCors(BrowserClient);
app.Run();

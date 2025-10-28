Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
    'Access-Control-Max-Age': '86400',
    'Access-Control-Allow-Credentials': 'false'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { category_slug } = await req.json();

    if (!category_slug) {
      return new Response(
        JSON.stringify({ error: { code: 'MISSING_CATEGORY', message: 'Category slug is required' } }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get OpenRouter API key from environment
    const openRouterKey = Deno.env.get('OPENROUTER_API_KEY');
    
    if (!openRouterKey) {
      // Return demo data if no API key
      return new Response(
        JSON.stringify({ 
          data: { 
            tools: getDemoTools(category_slug),
            message: 'Demo data returned. Configure OPENROUTER_API_KEY for real discovery.'
          } 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Search query based on category
    const searchQuery = `Find the latest and most popular AI tools in the "${category_slug}" category. For each tool, provide:
    1. Name
    2. Description (1-2 sentences)
    3. Website URL
    4. Logo URL (if available)
    5. Key features (3-5 bullet points)
    6. Pricing model (free tier, paid plans with approximate prices)
    
    Focus on tools launched or updated in 2024-2025. Return results in JSON format.`;

    // Call OpenRouter API for AI-powered search
    const aiResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://aiverse.app',
        'X-Title': 'AIverse Tool Discovery'
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          {
            role: 'user',
            content: searchQuery
          }
        ],
        temperature: 0.7,
        max_tokens: 4000
      })
    });

    if (!aiResponse.ok) {
      throw new Error(`OpenRouter API error: ${aiResponse.statusText}`);
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content;

    if (!content) {
      return new Response(
        JSON.stringify({ 
          data: { 
            tools: getDemoTools(category_slug),
            message: 'No AI response. Demo data returned.'
          } 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse AI response - extract JSON
    let tools = [];
    
    // Try to extract JSON from markdown code blocks
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || 
                     content.match(/\[[\s\S]*\]/);
    
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[0];
      try {
        const parsed = JSON.parse(jsonStr);
        tools = Array.isArray(parsed) ? parsed : parsed.tools || [];
      } catch (e) {
        // Fallback to demo data if parsing fails
        tools = getDemoTools(category_slug);
      }
    } else {
      // Fallback to demo data
      tools = getDemoTools(category_slug);
    }

    // Normalize tool format
    const normalizedTools = tools.map(tool => ({
      name: tool.name || tool.tool_name || 'Unknown Tool',
      description: tool.description || tool.desc || '',
      website_url: tool.website_url || tool.url || tool.website || '#',
      logo_url: tool.logo_url || tool.logo || null,
      features: tool.features || tool.key_features || [],
      pricing: normalizePricing(tool.pricing || tool.pricing_model),
      category: category_slug,
      source: 'AI Discovery (OpenRouter)'
    }));

    return new Response(
      JSON.stringify({ 
        data: { 
          tools: normalizedTools,
          count: normalizedTools.length
        } 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: {
          code: 'DISCOVERY_ERROR',
          message: error.message
        }
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function getDemoTools(category) {
  const demoToolsByCategory = {
    'text-generation': [
      {
        name: 'ChatGPT Pro',
        description: 'Advanced conversational AI with GPT-4 capabilities for text generation and analysis.',
        website_url: 'https://chat.openai.com',
        features: ['Natural conversations', 'Code generation', 'Creative writing'],
        pricing: { free_tier: 'Limited', paid_plans: [{ name: 'Plus', price: 20 }] },
        source: 'Demo Data'
      }
    ],
    'code-assistant': [
      {
        name: 'GitHub Copilot X',
        description: 'AI-powered code completion and generation tool integrated with your IDE.',
        website_url: 'https://github.com/features/copilot',
        features: ['Code completion', 'Bug detection', 'Documentation'],
        pricing: { free_tier: 'Students/OSS', paid_plans: [{ name: 'Pro', price: 10 }] },
        source: 'Demo Data'
      }
    ],
    'image-generation': [
      {
        name: 'DALL-E 3 Ultra',
        description: 'Create stunning images from text descriptions using advanced AI.',
        website_url: 'https://openai.com/dall-e-3',
        features: ['Text-to-image', 'High resolution', 'Style control'],
        pricing: { free_tier: 'None', paid_plans: [{ name: 'Credits', price: 15 }] },
        source: 'Demo Data'
      }
    ]
  };

  return demoToolsByCategory[category] || [
    {
      name: 'Sample AI Tool',
      description: 'A sample AI tool for demonstration purposes.',
      website_url: 'https://example.com',
      features: ['Feature 1', 'Feature 2', 'Feature 3'],
      pricing: { free_tier: 'Available', paid_plans: [] },
      source: 'Demo Data'
    }
  ];
}

function normalizePricing(pricing) {
  if (!pricing) {
    return { free_tier: 'Unknown', paid_plans: [] };
  }

  if (typeof pricing === 'string') {
    return { free_tier: pricing, paid_plans: [] };
  }

  if (typeof pricing === 'object') {
    return {
      free_tier: pricing.free_tier || pricing.free || 'Check website',
      paid_plans: pricing.paid_plans || pricing.plans || []
    };
  }

  return { free_tier: 'Unknown', paid_plans: [] };
}

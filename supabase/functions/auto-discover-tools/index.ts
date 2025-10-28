Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase configuration');
    }

    // Fetch all categories
    const categoriesResponse = await fetch(`${supabaseUrl}/rest/v1/categories?select=slug,name`, {
      headers: {
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!categoriesResponse.ok) {
      throw new Error('Failed to fetch categories');
    }

    const categories = await categoriesResponse.json();
    const results = [];

    // Run discovery for each category (limit to 3 to avoid timeouts)
    const categoriesToProcess = categories.slice(0, 3);

    for (const category of categoriesToProcess) {
      try {
        // Call discover-ai-tools function
        const discoverResponse = await fetch(`${supabaseUrl}/functions/v1/discover-ai-tools`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseServiceKey}`
          },
          body: JSON.stringify({ category_slug: category.slug })
        });

        const discoverData = await discoverResponse.json();
        
        if (discoverData.data && discoverData.data.tools) {
          const tools = discoverData.data.tools;
          
          // Get category ID
          const categoryResponse = await fetch(
            `${supabaseUrl}/rest/v1/categories?slug=eq.${category.slug}&select=id`,
            {
              headers: {
                'apikey': supabaseServiceKey,
                'Authorization': `Bearer ${supabaseServiceKey}`
              }
            }
          );
          
          const categoryData = await categoryResponse.json();
          const categoryId = categoryData[0]?.id;

          if (!categoryId) {
            continue;
          }

          // Auto-import tools with pending status
          for (const tool of tools) {
            const slug = tool.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            
            // Check if tool already exists
            const existingCheck = await fetch(
              `${supabaseUrl}/rest/v1/tools?slug=eq.${slug}&select=id`,
              {
                headers: {
                  'apikey': supabaseServiceKey,
                  'Authorization': `Bearer ${supabaseServiceKey}`
                }
              }
            );

            const existing = await existingCheck.json();
            
            if (existing.length > 0) {
              continue; // Skip if already exists
            }

            // Insert new tool
            await fetch(`${supabaseUrl}/rest/v1/tools`, {
              method: 'POST',
              headers: {
                'apikey': supabaseServiceKey,
                'Authorization': `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal'
              },
              body: JSON.stringify({
                name: tool.name,
                slug: slug,
                description: tool.description,
                website_url: tool.website_url,
                logo_url: tool.logo_url || null,
                category_id: categoryId,
                pricing: tool.pricing,
                tags: tool.features || [],
                status: 'pending',
                source: tool.source || 'Cron Discovery'
              })
            });
          }

          results.push({
            category: category.name,
            tools_found: tools.length,
            status: 'success'
          });
        }

      } catch (error) {
        results.push({
          category: category.name,
          status: 'error',
          error: error.message
        });
      }
    }

    return new Response(
      JSON.stringify({
        data: {
          processed_categories: results.length,
          results: results,
          timestamp: new Date().toISOString()
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: {
          code: 'CRON_ERROR',
          message: error.message
        }
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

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
        const url = new URL(req.url);
        const query = url.searchParams.get('q') || '';
        const limit = parseInt(url.searchParams.get('limit') || '10');

        if (!query || query.length < 2) {
            return new Response(JSON.stringify({
                data: { suggestions: [] }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Search in tool names and descriptions
        const searchQuery = `${supabaseUrl}/rest/v1/tools?status=eq.approved&or=(name.ilike.*${query}*,description.ilike.*${query}*)&limit=${limit}&select=id,name,slug,logo_url,category_id`;

        const response = await fetch(searchQuery, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        if (!response.ok) {
            throw new Error('Failed to search tools');
        }

        const tools = await response.json();

        // Format suggestions
        const suggestions = tools.map((tool: any) => ({
            id: tool.id,
            name: tool.name,
            slug: tool.slug,
            logoUrl: tool.logo_url,
            type: 'tool'
        }));

        return new Response(JSON.stringify({
            data: { 
                suggestions,
                query,
                count: suggestions.length
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Search autocomplete error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'SEARCH_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});

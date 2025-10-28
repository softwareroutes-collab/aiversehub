Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const url = new URL(req.url);
        const path = url.pathname.split('/').filter(p => p);
        const method = req.method;

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // GET /tools - List all tools with pagination and filters
        if (method === 'GET' && path.length === 0) {
            const page = parseInt(url.searchParams.get('page') || '1');
            const limit = parseInt(url.searchParams.get('limit') || '20');
            const category = url.searchParams.get('category');
            const search = url.searchParams.get('search');
            const status = url.searchParams.get('status') || 'approved';
            const sort = url.searchParams.get('sort') || 'created_at';
            const order = url.searchParams.get('order') || 'desc';

            const offset = (page - 1) * limit;
            
            let query = `${supabaseUrl}/rest/v1/tools?status=eq.${status}&order=${sort}.${order}&limit=${limit}&offset=${offset}`;
            
            if (category) {
                query += `&category_id=eq.${category}`;
            }
            
            if (search) {
                query += `&name=ilike.*${search}*`;
            }

            const response = await fetch(query, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch tools');
            }

            const tools = await response.json();

            // Get total count
            const countResponse = await fetch(
                `${supabaseUrl}/rest/v1/tools?status=eq.${status}${category ? `&category_id=eq.${category}` : ''}${search ? `&name=ilike.*${search}*` : ''}&select=count`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Prefer': 'count=exact'
                    }
                }
            );

            const totalCount = parseInt(countResponse.headers.get('Content-Range')?.split('/')[1] || '0');

            return new Response(JSON.stringify({
                data: {
                    tools,
                    pagination: {
                        page,
                        limit,
                        total: totalCount,
                        totalPages: Math.ceil(totalCount / limit)
                    }
                }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // GET /tools/:id - Get single tool
        if (method === 'GET' && path.length === 1) {
            const toolId = path[0];
            
            const response = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch tool');
            }

            const tools = await response.json();
            
            if (tools.length === 0) {
                return new Response(JSON.stringify({
                    error: { code: 'NOT_FOUND', message: 'Tool not found' }
                }), {
                    status: 404,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }

            return new Response(JSON.stringify({
                data: tools[0]
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // POST /tools - Create new tool
        if (method === 'POST' && path.length === 0) {
            const body = await req.json();
            
            const response = await fetch(`${supabaseUrl}/rest/v1/tools`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Failed to create tool: ${error}`);
            }

            const tool = await response.json();

            return new Response(JSON.stringify({
                data: tool[0]
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // PUT /tools/:id - Update tool
        if (method === 'PUT' && path.length === 1) {
            const toolId = path[0];
            const body = await req.json();
            
            const response = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({ ...body, updated_at: new Date().toISOString() })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Failed to update tool: ${error}`);
            }

            const tool = await response.json();

            return new Response(JSON.stringify({
                data: tool[0]
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // DELETE /tools/:id - Delete tool
        if (method === 'DELETE' && path.length === 1) {
            const toolId = path[0];
            
            const response = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Failed to delete tool: ${error}`);
            }

            return new Response(JSON.stringify({
                data: { success: true }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        // PATCH /tools/:id/approve - Approve pending tool
        if (method === 'PATCH' && path.length === 2 && path[1] === 'approve') {
            const toolId = path[0];
            
            const response = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({ 
                    status: 'approved',
                    updated_at: new Date().toISOString()
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Failed to approve tool: ${error}`);
            }

            const tool = await response.json();

            return new Response(JSON.stringify({
                data: tool[0]
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        return new Response(JSON.stringify({
            error: { code: 'NOT_FOUND', message: 'Route not found' }
        }), {
            status: 404,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Tool operations error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'TOOL_OPERATIONS_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});

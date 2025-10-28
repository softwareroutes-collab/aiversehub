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
        const { action, toolId, conversionData } = await req.json();

        if (!action || !toolId) {
            throw new Error('action and toolId are required');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Handle different tracking actions
        if (action === 'view') {
            // Increment view count
            const response = await fetch(`${supabaseUrl}/rest/v1/rpc/increment_view_count`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ tool_id: toolId })
            });

            if (!response.ok) {
                // Fallback: manually update view count
                const getResponse = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}&select=view_count`, {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    }
                });

                const tools = await getResponse.json();
                if (tools.length > 0) {
                    const currentCount = tools[0].view_count || 0;
                    await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ view_count: currentCount + 1 })
                    });
                }
            }

            return new Response(JSON.stringify({
                data: { success: true, action: 'view' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        if (action === 'click') {
            // Increment click count and update affiliate stats
            const today = new Date().toISOString().split('T')[0];

            // Update tool click count
            const getResponse = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}&select=click_count`, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            });

            const tools = await getResponse.json();
            if (tools.length > 0) {
                const currentCount = tools[0].click_count || 0;
                await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ click_count: currentCount + 1 })
                });
            }

            // Update or insert affiliate stats
            const statsResponse = await fetch(
                `${supabaseUrl}/rest/v1/affiliate_stats?tool_id=eq.${toolId}&date=eq.${today}`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    }
                }
            );

            const stats = await statsResponse.json();

            if (stats.length > 0) {
                // Update existing stats
                const currentClicks = stats[0].clicks || 0;
                await fetch(`${supabaseUrl}/rest/v1/affiliate_stats?tool_id=eq.${toolId}&date=eq.${today}`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ clicks: currentClicks + 1 })
                });
            } else {
                // Create new stats entry
                await fetch(`${supabaseUrl}/rest/v1/affiliate_stats`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        tool_id: toolId,
                        clicks: 1,
                        conversions: 0,
                        revenue: 0,
                        date: today
                    })
                });
            }

            return new Response(JSON.stringify({
                data: { success: true, action: 'click' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        if (action === 'conversion') {
            // Track affiliate conversion
            const today = new Date().toISOString().split('T')[0];
            const revenue = conversionData?.revenue || 0;

            const statsResponse = await fetch(
                `${supabaseUrl}/rest/v1/affiliate_stats?tool_id=eq.${toolId}&date=eq.${today}`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    }
                }
            );

            const stats = await statsResponse.json();

            if (stats.length > 0) {
                // Update existing stats
                const currentConversions = stats[0].conversions || 0;
                const currentRevenue = stats[0].revenue || 0;
                await fetch(`${supabaseUrl}/rest/v1/affiliate_stats?tool_id=eq.${toolId}&date=eq.${today}`, {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        conversions: currentConversions + 1,
                        revenue: currentRevenue + revenue
                    })
                });
            } else {
                // Create new stats entry
                await fetch(`${supabaseUrl}/rest/v1/affiliate_stats`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        tool_id: toolId,
                        clicks: 0,
                        conversions: 1,
                        revenue,
                        date: today
                    })
                });
            }

            return new Response(JSON.stringify({
                data: { success: true, action: 'conversion' }
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            });
        }

        throw new Error(`Unknown action: ${action}`);

    } catch (error) {
        console.error('Analytics tracker error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'ANALYTICS_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});

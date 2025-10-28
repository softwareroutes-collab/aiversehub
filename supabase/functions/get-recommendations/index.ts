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
        const { toolId, userId, limit = 5 } = await req.json();

        if (!toolId) {
            throw new Error('toolId is required');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Get current tool details
        const toolResponse = await fetch(`${supabaseUrl}/rest/v1/tools?id=eq.${toolId}`, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        if (!toolResponse.ok) {
            throw new Error('Failed to fetch tool details');
        }

        const tools = await toolResponse.json();
        if (tools.length === 0) {
            throw new Error('Tool not found');
        }

        const currentTool = tools[0];

        // Get user favorites if userId provided
        let userFavorites = [];
        if (userId) {
            const favoritesResponse = await fetch(
                `${supabaseUrl}/rest/v1/favorites?user_id=eq.${userId}&select=tool_id`,
                {
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                    }
                }
            );
            if (favoritesResponse.ok) {
                const favorites = await favoritesResponse.json();
                userFavorites = favorites.map((f: any) => f.tool_id);
            }
        }

        // Get similar tools by category
        let similarToolsQuery = `${supabaseUrl}/rest/v1/tools?status=eq.approved&category_id=eq.${currentTool.category_id}&id=neq.${toolId}&limit=20&select=id,name,slug,description,tags,category_id,view_count`;

        const similarResponse = await fetch(similarToolsQuery, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        if (!similarResponse.ok) {
            throw new Error('Failed to fetch similar tools');
        }

        let similarTools = await similarResponse.json();

        // If we have enough similar tools, score them
        if (similarTools.length >= limit) {
            // Simple scoring based on tag overlap and popularity
            const currentTags = currentTool.tags || [];
            
            similarTools = similarTools.map((tool: any) => {
                const toolTags = tool.tags || [];
                const tagOverlap = toolTags.filter((tag: string) => 
                    currentTags.includes(tag)
                ).length;
                
                const score = (tagOverlap * 10) + (tool.view_count || 0) * 0.1;
                
                return { ...tool, score };
            }).sort((a: any, b: any) => b.score - a.score).slice(0, limit);
        } else {
            // If not enough similar tools, get popular tools from other categories
            const popularQuery = `${supabaseUrl}/rest/v1/tools?status=eq.approved&id=neq.${toolId}&order=view_count.desc&limit=${limit}&select=id,name,slug,description,tags,category_id,view_count`;

            const popularResponse = await fetch(popularQuery, {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            });

            if (popularResponse.ok) {
                const popularTools = await popularResponse.json();
                similarTools = [...similarTools, ...popularTools].slice(0, limit);
            }
        }

        // Use OpenRouter AI for enhanced recommendations if we have similar tools
        if (similarTools.length > 0) {
            try {
                const prompt = `Given a user looking at "${currentTool.name}" (${currentTool.description}), 
                rank these ${similarTools.length} alternative AI tools by relevance: 
                ${similarTools.map((t: any, i: number) => `${i + 1}. ${t.name}: ${t.description}`).join('\n')}
                
                Return ONLY a comma-separated list of tool names in order of relevance, no explanations.`;

                const aiResponse = await fetch(`${supabaseUrl}/functions/v1/openrouter-proxy`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        taskType: 'recommendations',
                        prompt,
                        maxTokens: 200
                    })
                });

                if (aiResponse.ok) {
                    const aiData = await aiResponse.json();
                    const rankedNames = aiData.data?.response
                        ?.split(',')
                        .map((name: string) => name.trim())
                        .filter(Boolean);

                    if (rankedNames && rankedNames.length > 0) {
                        // Reorder tools based on AI ranking
                        const reorderedTools = [];
                        for (const name of rankedNames) {
                            const tool = similarTools.find((t: any) => 
                                t.name.toLowerCase() === name.toLowerCase()
                            );
                            if (tool) {
                                reorderedTools.push(tool);
                            }
                        }
                        
                        // Add any remaining tools not in AI response
                        similarTools.forEach((tool: any) => {
                            if (!reorderedTools.find((t: any) => t.id === tool.id)) {
                                reorderedTools.push(tool);
                            }
                        });
                        
                        similarTools = reorderedTools.slice(0, limit);
                    }
                }
            } catch (aiError) {
                console.error('AI recommendation error, using fallback:', aiError);
                // Continue with original similarTools
            }
        }

        return new Response(JSON.stringify({
            data: {
                recommendations: similarTools,
                basedOn: {
                    id: currentTool.id,
                    name: currentTool.name
                },
                count: similarTools.length
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Get recommendations error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'RECOMMENDATIONS_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});

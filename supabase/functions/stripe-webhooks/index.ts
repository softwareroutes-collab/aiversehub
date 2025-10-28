Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const signature = req.headers.get('stripe-signature');
        const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
        
        if (!webhookSecret) {
            throw new Error('Stripe webhook secret not configured');
        }

        const body = await req.text();
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Parse the webhook event (in production, verify signature)
        // For now, we'll trust the payload and parse it
        let event;
        try {
            event = JSON.parse(body);
        } catch (err) {
            throw new Error('Invalid JSON payload');
        }

        console.log('Received Stripe webhook:', event.type);

        // Handle different event types
        switch (event.type) {
            case 'customer.subscription.created':
            case 'customer.subscription.updated': {
                const subscription = event.data.object;
                const customerId = subscription.customer;
                const status = subscription.status;
                const priceId = subscription.items.data[0]?.price.id;

                // Determine subscription tier based on price
                let tier = 'free';
                if (status === 'active' || status === 'trialing') {
                    // Map price IDs to tiers (configure these in admin panel)
                    // For now, we'll use a simple logic
                    tier = 'premium';
                }

                // Find user by stripe customer ID
                const userResponse = await fetch(
                    `${supabaseUrl}/rest/v1/user_profiles?stripe_customer_id=eq.${customerId}`,
                    {
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                        }
                    }
                );

                const users = await userResponse.json();

                if (users && users.length > 0) {
                    const userId = users[0].id;

                    // Update user subscription tier
                    await fetch(`${supabaseUrl}/rest/v1/user_profiles?id=eq.${userId}`, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            subscription_tier: tier,
                            updated_at: new Date().toISOString()
                        })
                    });

                    console.log(`Updated user ${userId} to tier: ${tier}`);
                }

                break;
            }

            case 'customer.subscription.deleted': {
                const subscription = event.data.object;
                const customerId = subscription.customer;

                // Find user by stripe customer ID
                const userResponse = await fetch(
                    `${supabaseUrl}/rest/v1/user_profiles?stripe_customer_id=eq.${customerId}`,
                    {
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                        }
                    }
                );

                const users = await userResponse.json();

                if (users && users.length > 0) {
                    const userId = users[0].id;

                    // Downgrade to free tier
                    await fetch(`${supabaseUrl}/rest/v1/user_profiles?id=eq.${userId}`, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            subscription_tier: 'free',
                            updated_at: new Date().toISOString()
                        })
                    });

                    console.log(`Downgraded user ${userId} to free tier`);
                }

                break;
            }

            case 'checkout.session.completed': {
                const session = event.data.object;
                const customerId = session.customer;
                const userId = session.client_reference_id; // We'll pass user ID here

                if (userId && customerId) {
                    // Update user with Stripe customer ID
                    await fetch(`${supabaseUrl}/rest/v1/user_profiles?id=eq.${userId}`, {
                        method: 'PATCH',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            stripe_customer_id: customerId,
                            updated_at: new Date().toISOString()
                        })
                    });

                    console.log(`Linked user ${userId} to Stripe customer ${customerId}`);
                }

                break;
            }

            case 'invoice.payment_succeeded':
            case 'invoice.payment_failed': {
                const invoice = event.data.object;
                console.log(`Invoice ${event.type}:`, invoice.id);
                // Log payment events for analytics
                break;
            }

            default:
                console.log(`Unhandled event type: ${event.type}`);
        }

        return new Response(JSON.stringify({
            data: { received: true }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Stripe webhook error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'WEBHOOK_ERROR',
                message: error.message
            }
        }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});

CREATE Table winners(
    event_id UUID NOT NULL REFERENCES events(id),
    user_id TEXT NOT NULL,
    ticket_id UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    PRIMARY KEY (event_id, user_id) 
);
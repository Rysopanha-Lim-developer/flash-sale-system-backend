type CheckResult = {ok: true, cleanUserId: string, cleanEventId: string} |
{ok: false, error: "Invalid user id."} |
{ok: false, error: "Invalid event id."} 

export function ValidateBuyTicketReq(userId: unknown, eventId: unknown):CheckResult {

    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if(typeof userId !== "string" || !userId.trim()){
        return {ok: false, error: "Invalid user id."};
    };

    if(typeof eventId !== "string" || !uuidPattern.test(eventId)){
        return {ok: false, error: "Invalid event id."};
    };

    return {ok: true, cleanUserId: userId.trim(), cleanEventId: eventId};

};
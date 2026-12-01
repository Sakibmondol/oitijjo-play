DROP POLICY "Public catalog viewers receive R2 movie change notices" ON realtime.messages;

CREATE POLICY "Signed-in catalog viewers receive R2 movie change notices"
ON realtime.messages
FOR SELECT
TO authenticated
USING (realtime.topic() = 'r2-movies');
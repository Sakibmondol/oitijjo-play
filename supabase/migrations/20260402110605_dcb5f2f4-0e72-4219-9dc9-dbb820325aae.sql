CREATE POLICY "Anyone can delete plans"
ON public.subscription_plans
FOR DELETE
USING (true);
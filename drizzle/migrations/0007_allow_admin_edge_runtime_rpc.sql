GRANT EXECUTE ON FUNCTION public.r2_save_connection(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_connection_runtime(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_archive_connection(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_update_connection_status(UUID, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_movie_runtime(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_get_playback_target(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.r2_list_movies_admin(UUID) TO authenticated;
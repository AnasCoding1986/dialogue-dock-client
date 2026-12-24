import { useQuery } from "@tanstack/react-query";
import useAuth from "./useAuth";
import useAxiosSecure from "./useAxiosSecure";

// Every post by the signed-in user, newest first.
const useMyPosts = () => {
    const { user, loading } = useAuth();
    const axiosSecure = useAxiosSecure();

    const { data: myPosts = [], isPending, refetch } = useQuery({
        queryKey: ['myPosts', user?.email],
        enabled: !loading && !!user?.email,
        queryFn: async () => {
            const res = await axiosSecure.get('/allMsg/mine');
            return res.data;
        }
    });

    return { myPosts, isPending, refetch };
};

export default useMyPosts;

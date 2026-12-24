import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FiMessageSquare, FiUser, FiTrendingUp } from 'react-icons/fi';
import useAdmin from '../../Hooks/useAdmin';
import useAxiosSecure from '../../Hooks/useAxiosSecure';
import useMyPosts from '../../Hooks/useMyPosts';

const DashboardStats = () => {
    const [isAdmin] = useAdmin();
    const axiosSecure = useAxiosSecure();
    const { myPosts } = useMyPosts();

    const { data: totals } = useQuery({
        queryKey: ['platformStats'],
        enabled: isAdmin,
        queryFn: async () => {
            const res = await axiosSecure.get('/stats');
            return res.data;
        }
    });

    const sum = field => myPosts.reduce((total, post) => total + (parseInt(post[field]) || 0), 0);

    const stats = [
        {
            title: 'My Posts',
            value: myPosts.length,
            icon: FiMessageSquare,
            color: 'from-blue-500 to-blue-600',
            link: '/dashboard/mypost'
        },
        {
            title: 'Upvotes Received',
            value: sum('upvote'),
            icon: FiTrendingUp,
            color: 'from-purple-500 to-purple-600',
            link: '/dashboard/mypost'
        },
        {
            title: 'Comments Received',
            value: sum('commentsCount'),
            icon: FiMessageSquare,
            color: 'from-teal-500 to-teal-600',
            link: '/dashboard/mypost'
        },
    ];

    const adminStats = [
        {
            title: 'Total Users',
            value: totals?.totalUsers ?? '–',
            icon: FiUser,
            color: 'from-green-500 to-green-600',
            link: '/dashboard/manageusers'
        },
        {
            title: 'Total Comments',
            value: totals?.totalComments ?? '–',
            icon: FiMessageSquare,
            color: 'from-teal-500 to-teal-600',
            link: '/dashboard/adminprofile'
        },
        {
            title: 'Total Posts',
            value: totals?.totalPosts ?? '–',
            icon: FiTrendingUp,
            color: 'from-blue-500 to-blue-600',
            link: '/dashboard/manage-posts'
        },
    ];

    const displayStats = isAdmin ? adminStats : stats;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {displayStats.map((stat, index) => (
                <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                >
                    <Link to={stat.link}>
                        <div className={`bg-gradient-to-br ${stat.color} rounded-xl p-6 text-white shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1`}>
                            <div className="flex items-center justify-between">
                                <stat.icon className="text-4xl opacity-80" />
                                <div className="text-right">
                                    <p className="text-sm opacity-90 font-medium">{stat.title}</p>
                                    <p className="text-3xl font-bold font-montserrat">{stat.value}</p>
                                </div>
                            </div>
                        </div>
                    </Link>
                </motion.div>
            ))}
        </div>
    );
};

export default DashboardStats;

import { useNavigate } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";
import { motion } from "framer-motion";

const DeleteAccount = () => {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen w-full bg-[#f8fafc]"
    >
      <div className="w-full p-4 md:p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors text-gray-600"
          >
            <IoArrowBack size={24} />
          </button>
          <h1 className="text-xl md:text-2xl font-bold text-gray-800">
            Delete your Scraptox account
          </h1>
        </div>

        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100">
          <div className="prose max-w-none text-gray-600 space-y-4">
            <p>Last updated: 23 December 2026</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">Delete it in the app</h2>
            <p>Scraptox: open Profile, tap Delete account, and confirm.</p>
            <p>Scraptox Partner: open Profile, tap Delete account, and confirm. If your KYC is not approved yet, tap Log out at the top of the screen and choose Delete account.</p>
            <p>Your account is deleted immediately.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">Delete it without the app</h2>
            <p>Email <a className="text-emerald-700 underline" href="mailto:Scraptoxwork@gmail.com">Scraptoxwork@gmail.com</a> with the subject &quot;Delete my account&quot; and your registered mobile number. We will confirm that the number is yours and delete the account within 7 days.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">Before you delete</h2>
            <p>Finish or cancel open pickups and withdraw your wallet balance. Money left in the wallet and unused plan time are lost.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">What is deleted</h2>
            <p>Name, mobile number, email, addresses, saved bank details, photos, chats, support requests and notifications. For partners, also the Aadhaar number, KYC photos, vehicle number and location.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">What is kept</h2>
            <p>Order amounts, payments, wallet entries and withdrawal records (including the bank or UPI details a withdrawal was paid to), for as long as tax and accounting law requires. The order records no longer carry your name, phone number or street address.</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default DeleteAccount;

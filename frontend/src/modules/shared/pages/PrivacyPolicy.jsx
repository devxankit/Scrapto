import { useNavigate } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";
import { motion } from "framer-motion";

const PrivacyPolicy = () => {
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
            Privacy Policy
          </h1>
        </div>

        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100">
          <div className="prose max-w-none text-gray-600 space-y-4">
            <p>Last updated: 23 December 2026</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">1. Who this policy covers</h2>
            <p>This policy covers the Scraptox website, the Scraptox app for customers and the Scraptox Partner app for scrap collectors.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">2. Information we collect</h2>
            <p>Customers: name, mobile number, email, saved addresses, pickup details and photos, chats, reviews, support requests, wallet and payment records, and the bank or UPI details you enter for withdrawals.</p>
            <p>Partners: all of the above that applies, plus city, vehicle details, Aadhaar number, photos of your Aadhaar and driving licence, and a selfie, which we need to verify your identity.</p>
            <p>Location: read only while the app is open and only after you allow it. Customers: when you set a pickup address. Partners: when you go online or use the map. We do not collect location in the background.</p>
            <p>Device: a notification token, so we can send you updates about your orders.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">3. How we use it</h2>
            <p>To create your account and log you in with an OTP, arrange pickups and cleaning jobs, match customers with nearby partners, verify partners, process payments and withdrawals, send order updates, give support, and prevent fraud.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">4. Who we share it with</h2>
            <p>The partner assigned to a pickup sees the customer&apos;s name, phone number, address and photos. The customer sees the partner&apos;s name, phone number, photo, rating, vehicle and location.</p>
            <p>Service providers process data for us: Razorpay (payments), Google Firebase and Google Maps (notifications and maps), OpenStreetMap (addresses from a map point), Cloudinary (photo storage), MongoDB Atlas (database) and our SMS provider (OTP).</p>
            <p>We share data with authorities when the law requires it. We do not sell your personal data.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">5. Security</h2>
            <p>Data is sent over HTTPS. Aadhaar numbers are stored encrypted, and KYC photos are private and visible only to the team that checks them.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">6. How long we keep it</h2>
            <p>We keep your data while your account is active. When you delete your account we erase your personal data. We keep order amounts, payments, wallet entries and withdrawal records for as long as tax and accounting law requires.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">7. Your choices</h2>
            <p>You can edit your profile, turn off location, camera and notification permissions in your phone settings, and delete your account in the app or as described at <a className="text-emerald-700 underline" href="/delete-account">scraptox.com/delete-account</a>.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">8. Children</h2>
            <p>Scraptox is not meant for anyone under 18.</p>

            <h2 className="text-lg font-semibold text-gray-800 mt-6">9. Contact</h2>
            <p>Questions or requests about your data: <a className="text-emerald-700 underline" href="mailto:Scraptoxwork@gmail.com">Scraptoxwork@gmail.com</a>.</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default PrivacyPolicy;

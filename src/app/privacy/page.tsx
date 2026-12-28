import type { Metadata } from "next";
import { Cover } from "@/components/shell";

export const metadata: Metadata = { title: "प्रायव्हसी पॉलिसी | Privacy policy | शेती वही" };

const ISSUES = "https://github.com/Gaurav-Chaudhari-2003/sheti-vahi/issues";
const PERMISSIONS = "https://myaccount.google.com/permissions";
const POLICY = "https://developers.google.com/terms/api-services-user-data-policy";

export default function PrivacyPage() {
  return (
    <>
      <Cover title="प्रायव्हसी पॉलिसी" sub="Privacy policy, 28 डिसें 2026" back="/backup" />
      <main className="page pad prose">
        <section>
          <h2>तुमच्या नोंदी कुठे राहतात</h2>
          <p>पिकं, नोंदी, खर्च आणि विक्री तुमच्या फोनमध्ये राहतात. शेती वहीचा स्वतःचा सर्व्हर नाही. अ‍ॅप बनवणाऱ्याला तुमच्या नोंदी दिसत नाहीत. अ‍ॅपमध्ये जाहिराती किंवा ट्रॅकिंग नाही.</p>
          <h2>Google Drive जोडलं तर</h2>
          <p>तुम्ही स्वतः जोडलं तरच अ‍ॅप तुमच्या Drive मध्ये बॅकअपची फाइल बनवतं, बदलतं आणि वाचतं. अ‍ॅपला फक्त स्वतः बनवलेल्या फाइल दिसतात, बाकी Drive नाही. कोणतं खातं जोडलं आहे ते दाखवण्यासाठी तुमचा ईमेल आणि Google ची तात्पुरती परवानगी फोनमध्ये ठेवली जाते. ही माहिती कोणालाही दिली किंवा विकली जात नाही.</p>
          <h2>बंद करायचं असेल तर</h2>
          <p>बॅकअप पानावर &quot;Drive बॅकअप बंद करा&quot; दाबा. Drive मधली फाइल तुम्ही कधीही काढू शकता. परवानगी <a href={PERMISSIONS}>Google खात्यातून</a> पण काढता येते. फोनमधल्या नोंदी काढायच्या असतील तर अ‍ॅपमधून पीक काढा किंवा Chrome मधून अ‍ॅपचा डेटा पुसा.</p>
          <h2>प्रश्न असेल तर</h2>
          <p><a href={ISSUES}>GitHub वर लिहा</a>. तिथे लिहिलेलं सगळ्यांना दिसतं.</p>
        </section>
        <section lang="en">
          <h2>In English</h2>
          <p>Sheti Vahi is a farm expense diary. Crops, entries, costs and sales are stored on your phone. The app has no server of its own, no ads and no tracking, and its developer cannot see your records.</p>
          <p>Only if you connect Google Drive, the app creates, updates and reads its own backup files in your Drive. It uses the drive.file permission, so it cannot see any other file. Your email address, used to show which account is connected, and Google&apos;s temporary permission are kept on your phone. This data is used only for backup and restore. It is not sold or shared with anyone.</p>
          <p>To stop, turn off Drive backup in the app. You can delete the backup files from your Drive and remove the permission in your <a href={PERMISSIONS}>Google Account</a> at any time. To delete records on the phone, delete the crop in the app or clear the site&apos;s data in Chrome.</p>
          <p>The app&apos;s use of information received from Google APIs follows the <a href={POLICY}>Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
          <p>The app&apos;s pages are hosted on GitHub Pages, and Google&apos;s sign-in script loads when you open the backup page or have Drive connected. Like any website, GitHub and Google can then see your IP address.</p>
          <p>Questions: <a href={ISSUES}>open an issue on GitHub</a>. Issues are public.</p>
        </section>
      </main>
    </>
  );
}

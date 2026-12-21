import type { Shop } from "../domain/shop";
import { defaultPolicyPages } from "../domain/content";

export function samplePages(): Shop["pages"] {
  return {
    ...defaultPolicyPages(),
    hero: {
      en: {
        title: "Dental supplies,",
        intro: "simplified.",
        body: "Trusted brands and everyday essentials for your practice.",
      },
      ar: {
        title: "مستلزمات الأسنان",
        intro: "بكل بساطة.",
        body: "علامات تجارية موثوقة ومستلزمات يومية لعيادتك.",
      },
    },
    endo: {
      en: {
        title: "Precision in",
        intro: "every detail.",
        body: "Explore rotary files for your endodontic toolkit.",
      },
      ar: {
        title: "الدقة في",
        intro: "كل تفصيلة.",
        body: "اكتشف مبارد علاج الجذور الدوارة.",
      },
    },
    gloves: {
      en: {
        title: "Everyday",
        intro: "protection.",
        body: "Stock up on examination gloves and surgical masks.",
      },
      ar: {
        title: "حماية",
        intro: "يومية.",
        body: "جهّز عيادتك بقفازات الفحص والكمامات الطبية.",
      },
    },
    about: {
      en: {
        title: "About us",
        intro:
          "Kelancare brings the everyday supplies of a dental practice together in one place.",
        body: "From your first tray of instruments to a weekly restock of gloves, finding the right item starts with the details. Compare sizes, shades and pack formats on each product page before adding anything to your cart.\n\nSave the products you use most to your wishlist. When you come back, you can check availability, revisit your choices and follow your orders from your account.\n\nThis is a demo store. The catalog, prices and orders are examples.",
      },
      ar: {
        title: "من نحن",
        intro: "تجمع كيلان كير احتياجات عيادة الأسنان اليومية في مكان واحد.",
        body: "من تجهيز أول صينية أدوات إلى تجديد مخزون القفازات أسبوعيًا، تبدأ عملية الشراء بالتفاصيل. يمكنك مقارنة المقاسات ودرجات الألوان وأحجام العبوات في صفحة كل منتج قبل إضافته إلى السلة.\n\nاحفظ المنتجات التي تستخدمها باستمرار في المفضلة لتراجع مدى توفرها وخياراتها عند عودتك. ويمكنك متابعة طلباتك من حسابك.\n\nهذا متجر تجريبي، والمنتجات والأسعار والطلبات أمثلة توضيحية.",
      },
    },
    privacy: {
      en: {
        title: "Privacy policy",
        intro:
          "This demo stores your changes in this browser. Use sample information only and keep patient details out of the store.",
        body: "Your cart, wishlist, sample orders, delivery details, saved locations, listings, uploaded images and store settings are saved in local storage. The storefront, admin and supplier views share this data in the same browser profile on this site.\n\nThe demo also remembers your language and appearance preferences. Other people using this browser profile can access saved information.\n\nReset demo data in admin settings to restore the seeded store. Clear this site’s data in your browser to remove saved data and preferences.",
      },
      ar: {
        title: "سياسة الخصوصية",
        intro:
          "يحفظ هذا المتجر التجريبي تغييراتك في هذا المتصفح. استخدم معلومات تجريبية فقط ولا تُدخل أي بيانات تخص المرضى.",
        body: "تُحفظ السلة والمفضلة والطلبات التجريبية وبيانات التوصيل والمواقع المحفوظة والمنتجات والصور المرفوعة وإعدادات المتجر في التخزين المحلي. تشترك واجهات المتجر والإدارة والمورّد في هذه البيانات عند استخدام ملف المتصفح نفسه على هذا الموقع.\n\nيتذكر المتجر أيضًا تفضيلات اللغة والمظهر. يستطيع أي شخص يستخدم ملف المتصفح نفسه الوصول إلى المعلومات المحفوظة.\n\nيمكنك استعادة البيانات التجريبية المولّدة من إعدادات الإدارة. ولحذف البيانات والتفضيلات المحفوظة، امسح بيانات هذا الموقع من المتصفح.",
      },
    },
  };
}
